<?php

use App\Exceptions\InsufficientStockException;
use App\Models\{Brand, Category, Inventory, InventoryMovement, Product, StockReservation, Warehouse};
use App\Services\InventoryService;

beforeEach(function () {
    Warehouse::create(['name' => 'Principal', 'is_default' => true]);
    $brand = Brand::create(['name' => 'B', 'slug' => 'b']);
    $cat = Category::create(['name' => 'C', 'slug' => 'c']);
    $product = Product::create(['brand_id' => $brand->id, 'category_id' => $cat->id, 'name' => 'P', 'slug' => 'p']);
    $product->variants()->create(['sku' => 'SKU-1', 'size' => '42', 'price_xof' => 45000]);
});

it('augmente le stock à la réception', function () {
    app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 5, 'receipt:1');

    expect(Inventory::first()->quantity_on_hand)->toBe(5);
    expect(InventoryMovement::count())->toBe(1);
});

it('est idempotent : rejouer une réception n\'ajoute rien', function () {
    app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 5, 'receipt:1');
    app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 5, 'receipt:1');

    expect(Inventory::first()->quantity_on_hand)->toBe(5);
    expect(InventoryMovement::count())->toBe(1);
});

it('refuse une quantité de réception invalide', function () {
    app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 0, 'receipt:x');
})->throws(InvalidArgumentException::class);

it('réserve du stock disponible', function () {
    app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 3, 'receipt:1');
    app(InventoryService::class)->reserve(Product::firstOrFail()->variants()->firstOrFail()->id, 2);

    $inv = Inventory::first();
    expect($inv->quantity_reserved)->toBe(2);
    expect($inv->available())->toBe(1);
});

it('refuse de réserver plus que le disponible', function () {
    app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 1, 'receipt:1');
    app(InventoryService::class)->reserve(Product::firstOrFail()->variants()->firstOrFail()->id, 2);
})->throws(InsufficientStockException::class);

it('ne permet pas de réserver deux fois la dernière pièce', function () {
    app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 1, 'receipt:1');
    app(InventoryService::class)->reserve(Product::firstOrFail()->variants()->firstOrFail()->id, 1);

    expect(fn () => app(InventoryService::class)->reserve(Product::firstOrFail()->variants()->firstOrFail()->id, 1))
        ->toThrow(InsufficientStockException::class);
});

it('libère une réservation et remet le stock disponible', function () {
    app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 2, 'receipt:1');
    $res = app(InventoryService::class)->reserve(Product::firstOrFail()->variants()->firstOrFail()->id, 2);

    app(InventoryService::class)->release($res);
    app(InventoryService::class)->release($res->fresh()); // double libération sans effet

    expect(Inventory::first()->quantity_reserved)->toBe(0);
    expect($res->fresh()->status)->toBe('released');
});

it('consomme une réservation : sort le stock physique', function () {
    app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 2, 'receipt:1');
    $res = app(InventoryService::class)->reserve(Product::firstOrFail()->variants()->firstOrFail()->id, 1);

    app(InventoryService::class)->consume($res);
    app(InventoryService::class)->consume($res->fresh()); // idempotent

    $inv = Inventory::first();
    expect($inv->quantity_on_hand)->toBe(1);
    expect($inv->quantity_reserved)->toBe(0);
    expect(InventoryMovement::where('type', 'sale')->count())->toBe(1);
});

it('corrige par mouvement compensatoire sans modifier l\'original', function () {
    $mv = app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 5, 'receipt:1');
    app(InventoryService::class)->reverse($mv, 'Erreur de saisie');

    expect(Inventory::first()->quantity_on_hand)->toBe(0);
    expect(InventoryMovement::count())->toBe(2);
    expect(InventoryMovement::where('type', 'reversal')->first()->reverses_movement_id)->toBe($mv->id);
});

it('interdit la modification d\'un mouvement de stock', function () {
    $mv = app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 5, 'receipt:1');
    $mv->update(['quantity' => 99]);
})->throws(LogicException::class);

it('expire les réservations échues', function () {
    app(InventoryService::class)->receive(Product::firstOrFail()->variants()->firstOrFail()->id, 2, 'receipt:1');
    $res = app(InventoryService::class)->reserve(Product::firstOrFail()->variants()->firstOrFail()->id, 2, ttlMinutes: -1);

    $this->artisan('stock:expire-reservations')->assertSuccessful();

    expect($res->fresh()->status)->toBe('expired');
    expect(Inventory::first()->quantity_reserved)->toBe(0);
});
