<?php
namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Http\Requests\Control\AttachImageRequest;
use App\Models\{AuditLog, Product, ProductImage};
use Illuminate\Http\{JsonResponse, Request, Response};
use Illuminate\Support\Facades\DB;

class ProductImageController extends Controller
{
    public function store(AttachImageRequest $request, Product $product): JsonResponse
    {
        $image = $product->images()->create($request->validated() + [
            'position' => ($product->images()->max('position') ?? -1) + 1,
        ]);
        AuditLog::record('product.image_attached', $request->user()->id, subject: $product);

        return response()->json($image->load('media'), 201);
    }

    public function reorder(Request $request, Product $product): JsonResponse
    {
        $data = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'distinct'],
        ]);

        $given = collect($data['ids'])->map(fn ($i) => (int) $i)->sort()->values()->all();
        $current = $product->images()->pluck('id')->map(fn ($i) => (int) $i)->sort()->values()->all();
        abort_if($given !== $current, 422, 'La liste doit contenir exactement les images du produit.');

        DB::transaction(function () use ($data) {
            foreach ($data['ids'] as $position => $id) {
                ProductImage::whereKey($id)->update(['position' => $position]);
            }
        });

        return response()->json(['ok' => true]);
    }

    public function destroy(Request $request, ProductImage $image): Response
    {
        $image->delete(); // la bibliothèque garde le fichier
        AuditLog::record('product.image_detached', $request->user()->id, ['product_id' => $image->product_id]);

        return response()->noContent();
    }
}
