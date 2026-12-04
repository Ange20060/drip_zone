<?php

use App\Models\{Brand, Category, Product, User};

it('archives and restores a product and exposes its activity to owners only', function () {
    $brand = Brand::create(['name' => 'Archive test brand', 'slug' => 'archive-brand']);
    $category = Category::create(['name' => 'Archive test category', 'slug' => 'archive-category']);
    $product = Product::create([
        'brand_id' => $brand->id,
        'category_id' => $category->id,
        'name' => 'Archived sneaker',
        'slug' => 'archived-sneaker',
        'published_at' => now()->subDay(),
    ]);

    $this->getJson('/api/v1/control/audit-logs')->assertUnauthorized();
    $user = User::factory()->create(['role' => 'owner']);
    $token = $user->createToken('archive-audit-test')->plainTextToken;

    $this->withToken($token)->deleteJson("/api/v1/control/products/{$product->id}")->assertNoContent();
    $this->withToken($token)->getJson('/api/v1/control/archive/products?q=archived')
        ->assertOk()
        ->assertJsonPath('data.0.name', 'Archived sneaker');

    $this->withToken($token)->postJson("/api/v1/control/archive/products/{$product->id}/restore")
        ->assertOk()
        ->assertJsonPath('data.name', 'Archived sneaker');
    expect(Product::findOrFail($product->id)->trashed())->toBeFalse();

    $this->withToken($token)->getJson('/api/v1/control/audit-logs?q=product')
        ->assertOk()
        ->assertJsonPath('meta.current_page', 1)
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.action', 'product.restored');
});
