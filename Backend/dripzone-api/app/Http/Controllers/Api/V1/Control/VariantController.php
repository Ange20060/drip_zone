<?php
namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Http\Requests\Control\VariantRequest;
use App\Http\Resources\Control\VariantResource;
use App\Models\{AuditLog, Product, ProductVariant};
use Illuminate\Http\{JsonResponse, Request, Response};

class VariantController extends Controller
{
    public function store(VariantRequest $request, Product $product): JsonResponse
    {
        $variant = $product->variants()->create($request->validated());
        AuditLog::record('variant.created', $request->user()->id, subject: $variant);

        return (new VariantResource($variant->load('inventory')))->response()->setStatusCode(201);
    }

    public function update(VariantRequest $request, ProductVariant $variant): VariantResource
    {
        $variant->update($request->validated());
        AuditLog::record('variant.updated', $request->user()->id, subject: $variant);

        return new VariantResource($variant->load('inventory'));
    }

    public function destroy(Request $request, ProductVariant $variant): Response
    {
        // Une variante avec historique de stock ne se supprime pas : on la désactive.
        abort_if(
            $variant->inventory()->exists() || \App\Models\InventoryMovement::where('variant_id', $variant->id)->exists(),
            409,
            'Cette variante a un historique de stock : désactive-la (is_active=false).',
        );
        $variant->delete();
        AuditLog::record('variant.deleted', $request->user()->id, ['sku' => $variant->sku]);

        return response()->noContent();
    }
}
