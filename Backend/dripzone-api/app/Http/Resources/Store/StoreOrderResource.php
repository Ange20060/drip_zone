<?php

namespace App\Http\Resources\Store;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StoreOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'reference' => $this->reference,
            'status' => $this->status,
            'subtotal_xof' => $this->subtotal_xof,
            'discount_xof' => $this->discount_xof,
            'promo_code' => $this->promoCode?->code,
            'delivery_fee_xof' => $this->delivery_fee_xof,
            'delivery_fee_pending' => $this->delivery_fee_xof === null,
            'total_xof' => $this->total_xof,
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'product_name' => $item->product_name,
                'sku' => $item->sku,
                'size' => $item->size,
                'color' => $item->color,
                'quantity' => $item->quantity,
                'unit_price_xof' => $item->unit_price_xof,
                'subtotal_xof' => $item->subtotal_xof,
            ])->values()),
        ];
    }
}
