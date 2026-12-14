<?php

use App\Models\Brand;
use App\Models\Category;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\PurchaseOrder;
use App\Models\Supplier;
use App\Models\User;
use App\Models\Warehouse;
use App\Services\InventoryService;

beforeEach(function () {
    Warehouse::create(['name' => 'Principal', 'is_default' => true]);
    $this->withToken(User::factory()->create(['role' => 'owner'])->createToken('t')->plainTextToken);
});

function invVariant(array $attrs = []): ProductVariant
{
    $b = Brand::firstOrCreate(['slug' => 'b'], ['name' => 'B']);
    $c = Category::firstOrCreate(['slug' => 'c'], ['name' => 'C']);
    $p = Product::create(['brand_id' => $b->id, 'category_id' => $c->id, 'name' => 'Produit '.uniqid(), 'slug' => 'p'.uniqid()]);

    return $p->variants()->create($attrs + ['sku' => 'S'.uniqid(), 'size' => '42', 'price_xof' => 45000]);
}

function invStock($t, $variant, int $qty): void
{
    app(InventoryService::class)->receive($variant->id, $qty, 'k'.uniqid());
}

function adjustCall($t, int $variantId, int $qty, string $reason = 'count_correction', ?string $key = null, array $extra = [])
{
    return $t->postJson('/api/v1/control/inventory/adjustments', [
        'variant_id' => $variantId, 'quantity' => $qty, 'reason' => $reason,
        'idempotency_key' => $key ?? 'adj-'.uniqid(),
    ] + $extra);
}

it('exige l\'authentification', function () {
    $this->withHeader('Authorization', '')->getJson('/api/v1/control/inventory')->assertUnauthorized();
});

it('calcule le disponible et le statut, et filtre par statut', function () {
    $a = invVariant();
    invStock($this, $a, 10);                                    // ok
    $b = invVariant();
    invStock($this, $b, 3);
    app(InventoryService::class)->reserve($b->id, 2);     // available 1 → low
    $c = invVariant();
    invStock($this, $c, 1);
    app(InventoryService::class)->reserve($c->id, 1);     // available 0 → out

    $response = $this->getJson('/api/v1/control/inventory')
        ->assertOk()
        ->assertJsonPath('meta.current_page', 1)
        ->assertJsonPath('meta.last_page', 1);
    $rows = collect($response->json('data'))->keyBy('variant_id');

    expect($rows[$a->id]['status'])->toBe('ok');
    expect($rows[$b->id])->toMatchArray(['status' => 'low', 'available' => 1, 'reserved' => 2]);
    expect($rows[$c->id]['status'])->toBe('out');

    $this->getJson('/api/v1/control/inventory?status=low')->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/control/inventory?status=out')->assertJsonCount(1, 'data');
});

it('recherche par SKU sans que % soit un joker', function () {
    $a = invVariant(['sku' => 'AIR-42']);
    invStock($this, $a, 5);
    $b = invVariant(['sku' => 'DUNK-42']);
    invStock($this, $b, 5);

    $this->getJson('/api/v1/control/inventory?q=air')->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/control/inventory?q='.urlencode('%'))->assertJsonCount(0, 'data');
});

it('ajuste le stock à la hausse avec un mouvement journalisé', function () {
    $v = invVariant();

    adjustCall($this, $v->id, 5, 'found')->assertCreated()->assertJsonPath('on_hand', 5);

    $m = InventoryMovement::where('type', 'adjustment')->first();
    expect($m->quantity)->toBe(5)->and($m->reason)->toBe('found');
});

it('ajuste le stock à la baisse', function () {
    $v = invVariant();
    invStock($this, $v, 10);

    adjustCall($this, $v->id, -3, 'damage')->assertCreated()->assertJsonPath('on_hand', 7);
    expect(InventoryMovement::where('quantity', -3)->count())->toBe(1);
});

it('refuse de descendre sous le stock réservé', function () {
    $v = invVariant();
    invStock($this, $v, 3);
    app(InventoryService::class)->reserve($v->id, 2);

    adjustCall($this, $v->id, -2, 'loss')->assertStatus(409);
    expect(Inventory::first()->quantity_on_hand)->toBe(3);

    adjustCall($this, $v->id, -1, 'loss')->assertCreated(); // 2 restent, 2 sont réservés
});

it('exige un motif valide', function () {
    $v = invVariant();

    $this->postJson('/api/v1/control/inventory/adjustments', [
        'variant_id' => $v->id, 'quantity' => 1, 'idempotency_key' => 'adj-no-reason',
    ])->assertStatus(422)->assertJsonValidationErrors('reason');

    adjustCall($this, $v->id, 1, 'caprice')->assertStatus(422)->assertJsonValidationErrors('reason');
});

it('exige une note pour le motif « other »', function () {
    $v = invVariant();

    adjustCall($this, $v->id, 1, 'other')->assertStatus(422)->assertJsonValidationErrors('note');
    adjustCall($this, $v->id, 1, 'other', null, ['note' => 'Cadeau fournisseur'])->assertCreated();
});

it('refuse un ajustement nul', function () {
    $v = invVariant();

    adjustCall($this, $v->id, 0)->assertStatus(422)->assertJsonValidationErrors('quantity');
});

it('est idempotent : rejouer un ajustement ne change rien', function () {
    $v = invVariant();
    invStock($this, $v, 4);

    adjustCall($this, $v->id, -1, 'loss', 'adj-same-0001')->assertCreated();
    $replay = adjustCall($this, $v->id, -1, 'loss', 'adj-same-0001')->assertOk();

    expect($replay->json('replayed'))->toBeTrue();
    expect(Inventory::first()->quantity_on_hand)->toBe(3);
    expect(InventoryMovement::where('type', 'adjustment')->count())->toBe(1);
});

it('modifie le seuil de stock faible', function () {
    $v = invVariant();
    invStock($this, $v, 4);
    $inv = Inventory::first();

    $this->patchJson("/api/v1/control/inventory/{$inv->id}/threshold", ['low_stock_threshold' => 6])
        ->assertOk()->assertJsonPath('low_stock_threshold', 6);

    $this->patchJson("/api/v1/control/inventory/{$inv->id}/threshold", ['low_stock_threshold' => -1])
        ->assertStatus(422);

    $this->getJson('/api/v1/control/inventory?status=low')->assertJsonCount(1, 'data');
});

it('remonte les alertes : stock faible, rupture, bons en retard', function () {
    $low = invVariant();
    invStock($this, $low, 3);
    Inventory::where('variant_id', $low->id)->update(['low_stock_threshold' => 5]);

    $out = invVariant();
    invStock($this, $out, 1);
    app(InventoryService::class)->reserve($out->id, 1);

    // En précommande : une rupture est normale, pas d'alerte
    $pre = invVariant(['is_preorderable' => true, 'preorder_lead_days' => 14]);
    invStock($this, $pre, 1);
    app(InventoryService::class)->reserve($pre->id, 1);

    $supplier = Supplier::create(['name' => 'F']);
    $late = PurchaseOrder::create(['supplier_id' => $supplier->id, 'status' => 'ordered', 'reference' => 'PO-LATE',
        'expected_at' => now()->subDays(3)->toDateString()]);
    $late->items()->create(['variant_id' => $low->id, 'quantity' => 5, 'received_quantity' => 2, 'unit_cost_xof' => 1000]);
    $future = PurchaseOrder::create(['supplier_id' => $supplier->id, 'status' => 'ordered', 'reference' => 'PO-OK',
        'expected_at' => now()->addDays(3)->toDateString()]);
    $future->items()->create(['variant_id' => $low->id, 'quantity' => 5, 'unit_cost_xof' => 1000]);

    $res = $this->getJson('/api/v1/control/inventory/alerts')->assertOk();

    $res->assertJsonCount(1, 'low_stock')->assertJsonCount(1, 'out_of_stock')->assertJsonCount(1, 'overdue_purchase_orders');
    expect($res->json('overdue_purchase_orders.0'))->toMatchArray(['reference' => 'PO-LATE', 'days_late' => 3, 'remaining_units' => 3]);
    expect($res->json('out_of_stock.0.variant_id'))->toBe($out->id);
});

it('filtre l\'historique des mouvements', function () {
    $v = invVariant();
    invStock($this, $v, 10);
    adjustCall($this, $v->id, -2, 'damage');
    $other = invVariant();
    invStock($this, $other, 1);

    $this->getJson('/api/v1/control/inventory/movements')
        ->assertJsonCount(3, 'data')
        ->assertJsonPath('meta.current_page', 1)
        ->assertJsonPath('meta.last_page', 1);
    $this->getJson("/api/v1/control/inventory/movements?variant_id={$v->id}")->assertJsonCount(2, 'data');

    $adj = $this->getJson('/api/v1/control/inventory/movements?type=adjustment')
        ->assertJsonCount(1, 'data');
    expect($adj->json('data.0'))->toMatchArray(['quantity' => -2, 'reason' => 'damage']);
});
