<?php

namespace App\Http\Controllers\Api\V1\Store;

use App\Http\Controllers\Controller;
use App\Models\ProductVariant;
use App\Services\PromoCodeService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class PromoCodeController extends Controller
{
    public function validateCode(Request $request, PromoCodeService $codes): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:32'],
            'items' => ['required', 'array', 'min:1', 'max:30'],
            'items.*.variant_id' => ['required', 'integer', 'distinct', 'exists:product_variants,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:50'],
        ]);

        $subtotal = 0;
        foreach ($data['items'] as $index => $line) {
            $variant = ProductVariant::with('product')->whereKey($line['variant_id'])->where('is_active', true)->first();
            if (! $variant || ! $variant->product->is_active || ! $variant->product->published_at || $variant->product->published_at->isFuture()) {
                throw ValidationException::withMessages([
                    "items.{$index}.variant_id" => 'Un article n’est plus disponible à la commande.',
                ]);
            }
            $subtotal += $variant->price_xof * $line['quantity'];
        }

        $quote = $codes->quote($data['code'], $subtotal);

        return response()->json([
            'code' => $quote['promo']->code,
            'discount_xof' => $quote['discount_xof'],
            'subtotal_xof' => $subtotal,
            'total_xof' => $subtotal - $quote['discount_xof'],
        ]);
    }
}
