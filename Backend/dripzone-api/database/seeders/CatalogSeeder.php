<?php
namespace Database\Seeders;

use App\Models\{Brand, Category, Product, Warehouse};
use App\Services\InventoryService;
use Illuminate\Database\Seeder;

class CatalogSeeder extends Seeder
{
    public function run(InventoryService $inventory): void
    {
        $warehouse = Warehouse::firstOrCreate(['name' => 'Stock principal'], ['is_default' => true]);

        Brand::firstOrCreate(['slug' => 'drip-zone'], ['name' => 'Drip Zone', 'is_own' => true]);
        $demo = Brand::firstOrCreate(['slug' => 'demo-brand'], ['name' => 'Demo Brand (fictive)']);

        foreach (['Sneakers', 'Clothing', 'Accessories'] as $i => $name) {
            Category::firstOrCreate(['slug' => strtolower($name)], ['name' => $name, 'position' => $i]);
        }
        $sneakers = Category::where('slug', 'sneakers')->first();

        $product = Product::firstOrCreate(['slug' => 'demo-sneaker'], [
            'brand_id' => $demo->id,
            'category_id' => $sneakers->id,
            'name' => 'Demo Sneaker (produit de test)',
            'description' => 'Produit fictif pour tests.',
            'availability_mode' => 'hybrid',
            'published_at' => now(),
        ]);

        // 42 : en stock (3 pièces) ; 43 : uniquement sur commande
        $v42 = $product->variants()->firstOrCreate(['sku' => 'DEMO-42-BLK'], [
            'size' => '42', 'color' => 'Noir', 'price_xof' => 45000, 'cost_xof' => 30000,
        ]);
        $product->variants()->firstOrCreate(['sku' => 'DEMO-43-BLK'], [
            'size' => '43', 'color' => 'Noir', 'price_xof' => 45000, 'cost_xof' => 30000,
            'is_preorderable' => true, 'preorder_lead_days' => 21,
        ]);

        $inventory->receive($v42->id, 3, 'seed:DEMO-42-BLK', $warehouse->id);
    }
}
