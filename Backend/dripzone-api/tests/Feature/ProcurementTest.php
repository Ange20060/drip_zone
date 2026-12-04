<?php

use App\Models\Brand;
use App\Models\Category;
use App\Models\GoodsReceipt;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Supplier;
use App\Models\SupplierProduct;
use App\Models\User;
use App\Models\Warehouse;

beforeEach(function () {
    Warehouse::create(['name' => 'Principal', 'is_default' => true]);
    $this->token = User::factory()->create(['role' => 'owner'])->createToken('t')->plainTextToken;
    $this->supplier = Supplier::create(['name' => 'Fournisseur Test']);
});

function procVariant(): ProductVariant
{
    $b = Brand::firstOrCreate(['slug' => 'b'], ['name' => 'B']);
    $c = Category::firstOrCreate(['slug' => 'c'], ['name' => 'C']);
    $p = Product::create(['brand_id' => $b->id, 'category_id' => $c->id, 'name' => 'P', 'slug' => 'p'.uniqid()]);

    return $p->variants()->create(['sku' => 'S'.uniqid(), 'size' => '42', 'price_xof' => 45000]);
}

function makeOrder($t, $variant, int $qty = 10, int $cost = 30000, bool $place = true): int
{
    $id = $t->withToken($t->token)->postJson('/api/v1/control/purchase-orders', [
        'supplier_id' => $t->supplier->id,
        'items' => [['variant_id' => $variant->id, 'quantity' => $qty, 'unit_cost_xof' => $cost]],
    ])->assertCreated()->json('data.id');

    if ($place) {
        $t->withToken($t->token)->postJson("/api/v1/control/purchase-orders/{$id}/place")->assertOk();
    }

    return $id;
}

function receive($t, int $poId, int $itemId, int $qty, string $key)
{
    return $t->withToken($t->token)->postJson("/api/v1/control/purchase-orders/{$poId}/receipts", [
        'idempotency_key' => $key,
        'lines' => [['purchase_order_item_id' => $itemId, 'quantity' => $qty]],
    ]);
}

function itemId($t, int $poId): int
{
    return $t->withToken($t->token)->getJson("/api/v1/control/purchase-orders/{$poId}")->json('data.items.0.id');
}

it('exige l\'authentification', function () {
    $this->getJson('/api/v1/control/suppliers')->assertUnauthorized();
});

it('retourne les métadonnées de pagination des fournisseurs', function () {
    $this->withToken($this->token)->getJson('/api/v1/control/suppliers')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.current_page', 1)
        ->assertJsonPath('meta.last_page', 1);
});

it('crée un fournisseur et son tarif', function () {
    $v = procVariant();

    $this->withToken($this->token)->postJson("/api/v1/control/suppliers/{$this->supplier->id}/products", [
        'variant_id' => $v->id, 'unit_cost_xof' => 28000, 'lead_days' => 21,
    ])->assertCreated();

    $this->withToken($this->token)->postJson("/api/v1/control/suppliers/{$this->supplier->id}/products", [
        'variant_id' => $v->id, 'unit_cost_xof' => 27000,
    ])->assertOk(); // mise à jour, pas de doublon

    expect(SupplierProduct::count())->toBe(1);
});

it('reprend le tarif fournisseur quand le coût n\'est pas fourni', function () {
    $v = procVariant();
    $this->supplier->products()->create(['variant_id' => $v->id, 'unit_cost_xof' => 28000]);

    $res = $this->withToken($this->token)->postJson('/api/v1/control/purchase-orders', [
        'supplier_id' => $this->supplier->id,
        'items' => [['variant_id' => $v->id, 'quantity' => 5]],
    ])->assertCreated();

    expect($res->json('data.items.0.unit_cost_xof'))->toBe(28000);
    expect($res->json('data.total_xof'))->toBe(140000);
    expect($res->json('data.reference'))->toStartWith('PO-');
});

it('refuse une ligne sans coût ni tarif fournisseur', function () {
    $v = procVariant();

    $this->withToken($this->token)->postJson('/api/v1/control/purchase-orders', [
        'supplier_id' => $this->supplier->id,
        'items' => [['variant_id' => $v->id, 'quantity' => 5]],
    ])->assertStatus(422)->assertJsonValidationErrors('items.0.unit_cost_xof');
});

it('interdit de modifier un bon déjà passé', function () {
    $po = makeOrder($this, procVariant());

    $this->withToken($this->token)->putJson("/api/v1/control/purchase-orders/{$po}", ['note' => 'x'])
        ->assertStatus(409);
});

it('n\'augmente pas le stock avant la réception', function () {
    makeOrder($this, procVariant());

    expect(Inventory::count())->toBe(0);
});

it('refuse une réception sur un bon en brouillon', function () {
    $v = procVariant();
    $po = makeOrder($this, $v, place: false);

    receive($this, $po, itemId($this, $po), 1, 'key-draft-0001')->assertStatus(409);
});

it('gère une réception partielle puis complète', function () {
    $v = procVariant();
    $po = makeOrder($this, $v, 10);
    $item = itemId($this, $po);

    $r1 = receive($this, $po, $item, 4, 'key-0001-aaaa')->assertCreated();
    expect($r1->json('purchase_order.status'))->toBe('partially_received');
    expect(Inventory::first()->quantity_on_hand)->toBe(4);

    $r2 = receive($this, $po, $item, 6, 'key-0002-bbbb')->assertCreated();
    expect($r2->json('purchase_order.status'))->toBe('received');
    expect(Inventory::first()->quantity_on_hand)->toBe(10);
    expect(InventoryMovement::where('type', 'receipt')->count())->toBe(2);
});

it('est idempotent : rejouer une réception n\'ajoute rien', function () {
    $v = procVariant();
    $po = makeOrder($this, $v, 10);
    $item = itemId($this, $po);

    receive($this, $po, $item, 4, 'key-same-0001')->assertCreated();
    $replay = receive($this, $po, $item, 4, 'key-same-0001')->assertOk();

    expect($replay->json('replayed'))->toBeTrue();
    expect(Inventory::first()->quantity_on_hand)->toBe(4);
    expect(GoodsReceipt::count())->toBe(1);
});

it('refuse de recevoir plus que la quantité commandée', function () {
    $v = procVariant();
    $po = makeOrder($this, $v, 10);
    $item = itemId($this, $po);

    receive($this, $po, $item, 11, 'key-over-0001')->assertStatus(422);
    expect(Inventory::count())->toBe(0);
    expect(GoodsReceipt::count())->toBe(0); // transaction annulée
});

it('refuse une clé d\'idempotence réutilisée sur un autre bon', function () {
    $po1 = makeOrder($this, procVariant());
    $po2 = makeOrder($this, procVariant());

    receive($this, $po1, itemId($this, $po1), 1, 'key-shared-0001')->assertCreated();
    receive($this, $po2, itemId($this, $po2), 1, 'key-shared-0001')->assertStatus(409);
});

it('clôture un bon partiellement reçu et bloque les réceptions suivantes', function () {
    $v = procVariant();
    $po = makeOrder($this, $v, 10);
    $item = itemId($this, $po);
    receive($this, $po, $item, 4, 'key-close-0001');

    $this->withToken($this->token)->postJson("/api/v1/control/purchase-orders/{$po}/close")
        ->assertOk()->assertJsonPath('data.status', 'closed');

    receive($this, $po, $item, 1, 'key-close-0002')->assertStatus(409);
});

it('refuse de clôturer un bon sans réception', function () {
    $po = makeOrder($this, procVariant());

    $this->withToken($this->token)->postJson("/api/v1/control/purchase-orders/{$po}/close")->assertStatus(409);
});

it('annule un bon non reçu mais pas un bon déjà reçu', function () {
    $v = procVariant();
    $a = makeOrder($this, $v);
    $this->withToken($this->token)->postJson("/api/v1/control/purchase-orders/{$a}/cancel")
        ->assertOk()->assertJsonPath('data.status', 'canceled');

    $b = makeOrder($this, $v);
    receive($this, $b, itemId($this, $b), 1, 'key-cancel-0001');
    $this->withToken($this->token)->postJson("/api/v1/control/purchase-orders/{$b}/cancel")->assertStatus(409);
});

it('suit les acomptes et refuse un dépassement du total', function () {
    $po = makeOrder($this, procVariant(), 10, 30000); // total 300 000

    $res = $this->withToken($this->token)->postJson("/api/v1/control/purchase-orders/{$po}/payments", [
        'amount_xof' => 100000, 'paid_at' => now()->toDateString(), 'method' => 'mobile_money',
    ])->assertOk();

    expect($res->json('data.paid_xof'))->toBe(100000);
    expect($res->json('data.balance_xof'))->toBe(200000);

    $this->withToken($this->token)->postJson("/api/v1/control/purchase-orders/{$po}/payments", [
        'amount_xof' => 200001, 'paid_at' => now()->toDateString(),
    ])->assertStatus(422)->assertJsonValidationErrors('amount_xof');
});

it('refuse de supprimer un fournisseur qui a des bons', function () {
    makeOrder($this, procVariant());

    $this->withToken($this->token)->deleteJson("/api/v1/control/suppliers/{$this->supplier->id}")->assertStatus(409);
});
