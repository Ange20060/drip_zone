<?php

use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\User;
use App\Models\Warehouse;
use App\Services\InventoryService;

beforeEach(function () {
    Warehouse::create(['name' => 'Principal', 'is_default' => true]);
});

function controlToken(): string
{
    $owner = User::factory()->create(['role' => 'owner']);

    return $owner->createToken('t')->plainTextToken;
}

function makeProduct(array $attrs = [], ?array $variants = null): Product
{
    static $n = 0;
    $n++;
    $brand = Brand::firstOrCreate(['slug' => 'demo'], ['name' => 'Demo']);
    $cat = Category::firstOrCreate(['slug' => 'sneakers'], ['name' => 'Sneakers']);

    $p = Product::create(array_merge([
        'brand_id' => $brand->id, 'category_id' => $cat->id,
        'name' => "Produit {$n}", 'slug' => "produit-{$n}",
        'published_at' => now()->subDay(),
    ], $attrs));

    foreach ($variants ?? [['size' => '42', 'price_xof' => 45000]] as $i => $v) {
        $p->variants()->create($v + ['sku' => "SKU-{$n}-{$i}", 'cost_xof' => 30000]);
    }

    return $p->load('variants');
}

function stock($variant, int $qty): void
{
    app(InventoryService::class)->receive($variant->id, $qty, 'k' . uniqid());
}

it('ne liste que les produits publiés et actifs', function () {
    makeProduct();
    makeProduct(['published_at' => null]);
    makeProduct(['is_active' => false]);

    $this->getJson('/api/v1/store/products')->assertOk()->assertJsonCount(1, 'data');
});

it('ne révèle jamais le prix d\'achat côté public', function () {
    $p = makeProduct();

    $json = json_encode($this->getJson('/api/v1/store/products')->json());
    $detail = json_encode($this->getJson("/api/v1/store/products/{$p->slug}")->json());

    expect($json)->not->toContain('cost_xof')->and($detail)->not->toContain('cost_xof');
});

it('renvoie 404 pour un produit non publié', function () {
    $p = makeProduct(['published_at' => null]);

    $this->getJson("/api/v1/store/products/{$p->slug}")->assertNotFound();
});

it('filtre par disponibilité', function () {
    $inStock = makeProduct();
    stock($inStock->variants->first(), 2);
    $pre = makeProduct([], [['size' => '42', 'price_xof' => 45000, 'is_preorderable' => true, 'preorder_lead_days' => 21]]);
    makeProduct(); // ni stock ni précommande

    $a = $this->getJson('/api/v1/store/products?availability=in_stock')->assertJsonCount(1, 'data');
    expect($a->json('data.0.slug'))->toBe($inStock->slug);

    $b = $this->getJson('/api/v1/store/products?availability=pre_order')->assertJsonCount(1, 'data');
    expect($b->json('data.0.slug'))->toBe($pre->slug);
});

it('calcule la disponibilité hybride', function () {
    $p = makeProduct([], [
        ['size' => '42', 'price_xof' => 45000],
        ['size' => '43', 'price_xof' => 45000, 'is_preorderable' => true, 'preorder_lead_days' => 14],
    ]);
    stock($p->variants[0], 1);

    $res = $this->getJson("/api/v1/store/products/{$p->slug}")->assertOk();

    expect($res->json('data.availability'))->toBe('hybrid');
    expect($res->json('data.variants.1.lead_days'))->toBe(14);
});

it('applique les filtres de variante à la même variante', function () {
    $p = makeProduct([], [
        ['size' => '42', 'price_xof' => 45000],
        ['size' => '43', 'price_xof' => 45000],
    ]);
    stock($p->variants[0], 1); // seule la 42 est en stock

    $this->getJson('/api/v1/store/products?size[]=43&availability=in_stock')->assertJsonCount(0, 'data');
    $this->getJson('/api/v1/store/products?size[]=42&availability=in_stock')->assertJsonCount(1, 'data');
});

it('filtre par prix et trie', function () {
    makeProduct(['name' => 'Cheap'], [['size' => '42', 'price_xof' => 10000]]);
    makeProduct(['name' => 'Luxe'], [['size' => '42', 'price_xof' => 90000]]);

    $this->getJson('/api/v1/store/products?price_min=50000')->assertJsonCount(1, 'data');

    $asc = $this->getJson('/api/v1/store/products?sort=price_asc')->json('data.*.name');
    expect($asc)->toBe(['Cheap', 'Luxe']);
});

it('supporte les caractères spéciaux dans la recherche', function () {
    makeProduct(['name' => 'Air 100%']);

    $this->getJson('/api/v1/store/products?q=' . urlencode('%'))->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/store/products?q=' . urlencode('zzz_'))->assertOk()->assertJsonCount(0, 'data');
});

it('exige l\'authentification pour le catalogue Control', function () {
    $this->getJson('/api/v1/control/products')->assertUnauthorized();
});

it('crée un produit avec ses variantes et génère le slug', function () {
    $brand = Brand::create(['name' => 'B', 'slug' => 'b']);
    $cat = Category::create(['name' => 'C', 'slug' => 'c']);

    $res = $this->withToken(controlToken())->postJson('/api/v1/control/products', [
        'brand_id' => $brand->id, 'category_id' => $cat->id, 'name' => 'Air Test',
        'variants' => [
            ['sku' => 'AT-42', 'size' => '42', 'price_xof' => 45000, 'cost_xof' => 30000],
            ['sku' => 'AT-43', 'size' => '43', 'price_xof' => 45000, 'is_preorderable' => true, 'preorder_lead_days' => 21],
        ],
    ])->assertCreated();

    expect($res->json('data.slug'))->toBe('air-test');
    expect($res->json('data.variants'))->toHaveCount(2);
    expect($res->json('data.variants.0.cost_xof'))->toBe(30000); // visible côté Control
});

it('génère un SKU unique pour les variantes sans SKU fourni', function () {
    $brand = Brand::create(['name' => 'B', 'slug' => 'b']);
    $cat = Category::create(['name' => 'C', 'slug' => 'c']);

    $res = $this->withToken(controlToken())->postJson('/api/v1/control/products', [
        'brand_id' => $brand->id, 'category_id' => $cat->id, 'name' => 'Air Auto SKU',
        'variants' => [
            ['size' => 'M', 'price_xof' => 45000],
            ['size' => 'L', 'price_xof' => 45000],
        ],
    ])->assertCreated();

    $skus = collect($res->json('data.variants'))->pluck('sku')->sort()->values();
    expect($skus)->toHaveCount(2)
        ->and($skus[0])->toMatch('/^DZ-P\d{6}-V01$/')
        ->and($skus[1])->toMatch('/^DZ-P\d{6}-V02$/')
        ->and($skus[0])->not->toBe($skus[1]);
});

it('refuse un SKU dupliqué', function () {
    $p = makeProduct();
    $existing = $p->variants->first()->sku;

    $this->withToken(controlToken())->postJson("/api/v1/control/products/{$p->id}/variants", [
        'sku' => $existing, 'size' => '44', 'price_xof' => 45000,
    ])->assertStatus(422)->assertJsonValidationErrors('sku');
});

it('refuse de supprimer une marque qui a des produits', function () {
    $p = makeProduct();

    $this->withToken(controlToken())->deleteJson("/api/v1/control/brands/{$p->brand_id}")->assertStatus(409);
});

it('expose les facettes des variantes publiées uniquement', function () {
    makeProduct([], [
        ['size' => '42', 'color' => 'Noir', 'price_xof' => 10000],
        ['size' => '9', 'color' => 'Blanc', 'price_xof' => 90000],
    ]);
    makeProduct(['published_at' => null], [['size' => '50', 'price_xof' => 1]]);

    $res = $this->getJson('/api/v1/store/facets')->assertOk();

    expect($res->json('data.sizes'))->toBe(['9', '42']);
    expect($res->json('data.price'))->toBe(['min' => 10000, 'max' => 90000]);
});
