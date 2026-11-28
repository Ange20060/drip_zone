<?php

namespace App\Http\Controllers\Api\V1\Store;

use App\Http\Controllers\Controller;
use App\Http\Requests\Store\CatalogIndexRequest;
use App\Http\Resources\Store\ProductResource;
use App\Models\{Brand, Category, Product, ProductVariant};
use App\Queries\ProductCatalogQuery;
use Illuminate\Http\JsonResponse;

class CatalogController extends Controller
{
  public function index(CatalogIndexRequest $request)
  {
    $filters = $request->validated();
    $products = (new ProductCatalogQuery($filters))->build()
      ->paginate($filters['per_page'] ?? 20)
      ->withQueryString();

    return ProductResource::collection($products);
  }

  public function show(string $slug): ProductResource
  {
    $product = Product::published()
      ->with([
        'brand:id,name,slug',
        'category:id,name,slug',
        'images.media',
        'variants' => fn($v) => $v->where('is_active', true)->with('inventory')
      ])
      ->where('slug', $slug)
      ->firstOrFail();

    return new ProductResource($product);
  }

  public function brands(): JsonResponse
  {
    return response()->json(['data' => Brand::orderBy('name')->get(['name', 'slug', 'is_own'])]);
  }

  public function categories(): JsonResponse
  {
    $tree = Category::whereNull('parent_id')
      ->with(['children' => fn($c) => $c->orderBy('position')->select('id', 'parent_id', 'name', 'slug')])
      ->orderBy('position')
      ->get(['id', 'name', 'slug']);

    return response()->json(['data' => $tree]);
  }

  public function facets(): JsonResponse
  {
    $variants = fn() => ProductVariant::query()
      ->where('is_active', true)
      ->whereHas('product', fn($p) => $p->published());

    return response()->json(['data' => [
      'sizes' => $variants()->whereNotNull('size')->distinct()->pluck('size')->sort(SORT_NATURAL)->values(),
      'colors' => $variants()->whereNotNull('color')->distinct()->orderBy('color')->pluck('color'),
      'price' => ['min' => $variants()->min('price_xof'), 'max' => $variants()->max('price_xof')],
    ]]);
  }
}
