<?php

use App\Models\{Brand, Category, Customer, Inventory, Order, Product, User, Warehouse};
use App\Services\InventoryService;

beforeEach(function () {
    Warehouse::create(['name' => 'Principal', 'is_default' => true]);
});

function orderProduct(array $variant = [], array $product = []): Product
{
    static $index = 0;
    $index++;
    $brand = Brand::firstOrCreate(['slug' => 'order-brand'], ['name' => 'Order brand']);
    $category = Category::firstOrCreate(['slug' => 'order-category'], ['name' => 'Order category']);
    $item = Product::create(array_merge([
        'brand_id' => $brand->id,
        'category_id' => $category->id,
        'name' => "Order sneaker {$index}",
        'slug' => "order-sneaker-{$index}",
        'published_at' => now()->subDay(),
    ], $product));
    $item->variants()->create(array_merge([
        'sku' => "ORDER-SKU-{$index}",
        'size' => '42',
        'price_xof' => 45000,
        'is_active' => true,
    ], $variant));

    return $item->load('variants');
}

function orderAdminToken(): string
{
    return User::factory()->create(['role' => 'owner'])->createToken('orders-test')->plainTextToken;
}

function addOrderStock(int $variantId, int $quantity = 5): void
{
    app(InventoryService::class)->receive($variantId, $quantity, 'order-test-' . uniqid());
}

function orderPayload(int $variantId, array $overrides = []): array
{
    return array_merge([
        'idempotency_key' => 'checkout-' . uniqid(),
        'customer_name' => 'Awa Mensah',
        'customer_phone' => '+229 97 00 00 00',
        'customer_email' => 'awa@example.test',
        'delivery_address' => 'Rue 123, quartier Zongo',
        'delivery_city' => 'Cotonou',
        'items' => [['variant_id' => $variantId, 'quantity' => 1]],
    ], $overrides);
}

it('crée une commande storefront avec prix serveur, client et adresse de livraison', function () {
    $product = orderProduct();
    addOrderStock($product->variants->first()->id);

    $response = $this->postJson('/api/v1/store/orders', orderPayload($product->variants->first()->id))
        ->assertCreated();

    expect($response->json('data.status'))->toBe(Order::STATUS_NEW)
        ->and($response->json('data.subtotal_xof'))->toBe(45000)
        ->and($response->json('data.delivery_fee_pending'))->toBeTrue()
        ->and($response->json('data.items.0.product_name'))->toBe($product->name)
        ->and($response->json('data.customer'))->toBeNull();
    expect(Customer::count())->toBe(1)
        ->and(Order::count())->toBe(1);
});

it('rejoue une commande avec la même clé sans créer de doublon', function () {
    $product = orderProduct();
    addOrderStock($product->variants->first()->id);
    $payload = orderPayload($product->variants->first()->id);

    $created = $this->postJson('/api/v1/store/orders', $payload)->assertCreated();
    $replayed = $this->postJson('/api/v1/store/orders', $payload)->assertOk();

    expect($replayed->json('data.reference'))->toBe($created->json('data.reference'))
        ->and(Order::count())->toBe(1)
        ->and(Customer::count())->toBe(1);
});

it('refuse une adresse manquante et les produits non publiés', function () {
    $product = orderProduct();
    $variantId = $product->variants->first()->id;

    $this->postJson('/api/v1/store/orders', orderPayload($variantId, ['delivery_address' => '']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('delivery_address');

    $product->update(['published_at' => null]);
    $this->postJson('/api/v1/store/orders', orderPayload($variantId))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('items.0.variant_id');
});

it('refuse les quantités sans stock sauf pour une variante précommandable', function () {
    $regular = orderProduct();
    $this->postJson('/api/v1/store/orders', orderPayload($regular->variants->first()->id, [
        'items' => [['variant_id' => $regular->variants->first()->id, 'quantity' => 1]],
    ]))->assertStatus(409);

    $preorder = orderProduct(['sku' => 'PREORDER-SKU', 'is_preorderable' => true, 'preorder_lead_days' => 14]);
    $this->postJson('/api/v1/store/orders', orderPayload($preorder->variants->first()->id))
        ->assertCreated();
});

it('réserve le stock à la confirmation et le consomme à la livraison', function () {
    $product = orderProduct();
    $variant = $product->variants->first();
    app(InventoryService::class)->receive($variant->id, 2, 'order-test-receipt');
    $token = orderAdminToken();
    $order = $this->postJson('/api/v1/store/orders', orderPayload($variant->id, [
        'items' => [['variant_id' => $variant->id, 'quantity' => 2]],
    ]))->assertCreated()->json('data');

    $inventory = Inventory::where('variant_id', $variant->id)->firstOrFail();
    expect($inventory->quantity_reserved)->toBe(0);

    $orderId = Order::where('reference', $order['reference'])->value('id');
    $statusUrl = "/api/v1/control/orders/{$orderId}/status";
    $this->withToken($token)->patchJson($statusUrl, ['status' => 'confirmed'])->assertOk();
    $inventory->refresh();
    expect($inventory->quantity_reserved)->toBe(2)
        ->and(\App\Models\StockReservation::whereNotNull('order_item_id')->first()->expires_at)->toBeNull();

    $this->withToken($token)->patchJson($statusUrl, ['status' => 'preparing'])->assertOk();
    $this->withToken($token)->patchJson($statusUrl, ['status' => 'shipped'])->assertOk();
    $this->withToken($token)->patchJson($statusUrl, ['status' => 'delivered'])->assertOk();

    $inventory->refresh();
    expect($inventory->quantity_on_hand)->toBe(0)
        ->and($inventory->quantity_reserved)->toBe(0)
        ->and(Order::findOrFail($orderId)->status)->toBe(Order::STATUS_DELIVERED);
});

it('annule une commande préparée en libérant ses réservations', function () {
    $product = orderProduct();
    $variant = $product->variants->first();
    app(InventoryService::class)->receive($variant->id, 3, 'order-cancel-receipt');
    $token = orderAdminToken();
    $order = $this->postJson('/api/v1/store/orders', orderPayload($variant->id))
        ->assertCreated()->json('data');
    $orderId = Order::where('reference', $order['reference'])->value('id');
    $statusUrl = "/api/v1/control/orders/{$orderId}/status";

    $this->withToken($token)->patchJson($statusUrl, ['status' => 'confirmed'])->assertOk();
    $this->withToken($token)->patchJson($statusUrl, ['status' => 'preparing'])->assertOk();
    $this->withToken($token)->patchJson($statusUrl, ['status' => 'canceled'])->assertOk();

    expect(Inventory::where('variant_id', $variant->id)->value('quantity_reserved'))->toBe(0);
});

it('protège les pages Control clients et permet de modifier les coordonnées', function () {
    $product = orderProduct();
    addOrderStock($product->variants->first()->id);
    $this->postJson('/api/v1/store/orders', orderPayload($product->variants->first()->id))->assertCreated();
    $this->getJson('/api/v1/control/customers')->assertUnauthorized();
    $token = orderAdminToken();

    $list = $this->withToken($token)->getJson('/api/v1/control/customers?q=awa')->assertOk();
    expect($list->json('data.0.orders_count'))->toBe(1);

    $customerId = $list->json('data.0.id');
    $this->withToken($token)->patchJson("/api/v1/control/customers/{$customerId}", [
        'name' => 'Awa M.',
        'notes' => 'Préfère être appelée avant livraison.',
    ])->assertOk()->assertJsonPath('data.name', 'Awa M.');
});

it('n’enregistre un virement qu’après frais confirmés et rapprochement bancaire', function () {
    $product = orderProduct();
    $variant = $product->variants->first();
    addOrderStock($variant->id);
    $order = $this->postJson('/api/v1/store/orders', orderPayload($variant->id))->assertCreated()->json('data');
    $orderId = Order::where('reference', $order['reference'])->value('id');
    $token = orderAdminToken();
    $endpoint = "/api/v1/control/orders/{$orderId}/bank-transfers";
    $payload = [
        'amount_xof' => 20000,
        'paid_at' => today()->toDateString(),
        'reference' => 'BANK-ORDER-001',
        'idempotency_key' => 'bank-transfer-order-001',
        'statement_verified' => true,
    ];

    $this->withToken($token)->postJson($endpoint, $payload)
        ->assertUnprocessable()
        ->assertJsonValidationErrors('order');

    $this->withToken($token)->patchJson("/api/v1/control/orders/{$orderId}/delivery-fee", [
        'delivery_fee_xof' => 3000,
    ])->assertOk()->assertJsonPath('data.total_xof', 48000);

    $this->withToken($token)->postJson($endpoint, array_merge($payload, ['statement_verified' => false]))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('statement_verified');

    $created = $this->withToken($token)->postJson($endpoint, $payload)->assertCreated();
    $replayed = $this->withToken($token)->postJson($endpoint, $payload)->assertOk();
    expect($replayed->json('replayed'))->toBeTrue()
        ->and(\App\Models\OrderPayment::count())->toBe(1);

    $this->withToken($token)->postJson($endpoint, array_merge($payload, [
        'amount_xof' => 30000,
        'reference' => 'BANK-ORDER-002',
        'idempotency_key' => 'bank-transfer-order-002',
    ]))->assertUnprocessable()->assertJsonValidationErrors('amount_xof');

    $summary = $this->withToken($token)->getJson('/api/v1/control/finance/summary?from=' . today()->toDateString() . '&to=' . today()->toDateString())
        ->assertOk();
    $summary
        ->assertJsonPath('verified_customer_payments_xof', 20000)
        ->assertJsonPath('supplier_payments_xof', 0);
    $this->withToken($token)->getJson('/api/v1/control/payments')
        ->assertOk()->assertJsonPath('meta.current_page', 1)->assertJsonPath('data.0.status', 'verified');
    $this->withToken($token)->getJson('/api/v1/control/payments/outstanding')
        ->assertOk()->assertJsonPath('meta.current_page', 1);
    expect($created->json('data.status'))->toBe('verified');
});

it('recalcule une remise promo côté serveur et respecte sa limite d’utilisation', function () {
    $product = orderProduct();
    $variant = $product->variants->first();
    addOrderStock($variant->id);
    $promo = \App\Models\PromoCode::create([
        'code' => 'DRIP10',
        'type' => 'percentage',
        'value' => 10,
        'usage_limit' => 1,
        'used_count' => 0,
        'is_active' => true,
    ]);
    $payload = orderPayload($variant->id, ['promo_code' => 'drip10']);

    $this->postJson('/api/v1/store/promo-codes/validate', [
        'code' => 'DRIP10',
        'items' => [['variant_id' => $variant->id, 'quantity' => 1]],
    ])->assertOk()
        ->assertJsonPath('discount_xof', 4500)
        ->assertJsonPath('total_xof', 40500);

    $this->postJson('/api/v1/store/orders', $payload)
        ->assertCreated()
        ->assertJsonPath('data.discount_xof', 4500)
        ->assertJsonPath('data.total_xof', 40500)
        ->assertJsonPath('data.promo_code', 'DRIP10');
    expect($promo->fresh()->used_count)->toBe(1);

    $this->postJson('/api/v1/store/promo-codes/validate', [
        'code' => 'DRIP10',
        'items' => [['variant_id' => $variant->id, 'quantity' => 1]],
    ])->assertUnprocessable()->assertJsonValidationErrors('promo_code');
});
