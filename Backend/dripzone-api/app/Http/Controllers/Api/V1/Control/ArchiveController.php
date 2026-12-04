<?php

namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Http\Resources\Control\ProductResource;
use App\Models\{AuditLog, Product};
use Illuminate\Http\Request;

class ArchiveController extends Controller
{
    private const WITH = ['brand:id,name,slug', 'category:id,name,slug', 'images.media', 'variants.inventory'];

    public function products(Request $request)
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:100']]);
        $products = Product::onlyTrashed()
            ->with(self::WITH)
            ->when($filters['q'] ?? null, function ($query, $term) {
                $like = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $term) . '%';
                $query->whereRaw("LOWER(name) LIKE LOWER(?) ESCAPE '!'", [$like]);
            })
            ->latest('deleted_at')
            ->paginate(20)
            ->withQueryString();

        return ProductResource::collection($products);
    }

    public function restore(Request $request, int $product): ProductResource
    {
        $archived = Product::onlyTrashed()->findOrFail($product);
        $archived->restore();
        AuditLog::record('product.restored', $request->user()->id, subject: $archived);

        return new ProductResource($archived->load(self::WITH));
    }
}
