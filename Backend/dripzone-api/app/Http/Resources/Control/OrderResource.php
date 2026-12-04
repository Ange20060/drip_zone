<?php

namespace App\Http\Resources\Control;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'source' => $this->source,
            'status' => $this->status,
            'customer' => $this->whenLoaded('customer', fn () => [
                'id' => $this->customer->id,
                'name' => $this->customer->name,
                'phone' => $this->customer->phone,
                'email' => $this->customer->email,
            ]),
            'delivery_address' => $this->delivery_address,
            'delivery_city' => $this->delivery_city,
            'delivery_instructions' => $this->delivery_instructions,
            'delivery_fee_xof' => $this->delivery_fee_xof,
            'subtotal_xof' => $this->subtotal_xof,
            'discount_xof' => $this->discount_xof,
            'promo_code' => $this->promoCode?->code,
            'total_xof' => $this->total_xof,
            'created_at' => $this->created_at,
            'delivered_at' => $this->delivered_at,
            'canceled_at' => $this->canceled_at,
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'id' => $item->id,
                'variant_id' => $item->variant_id,
                'product_name' => $item->product_name,
                'sku' => $item->sku,
                'size' => $item->size,
                'color' => $item->color,
                'quantity' => $item->quantity,
                'unit_price_xof' => $item->unit_price_xof,
                'subtotal_xof' => $item->subtotal_xof,
            ])->values()),
            'status_history' => $this->whenLoaded('statusHistory', fn () => $this->statusHistory->map(fn ($history) => [
                'from_status' => $history->from_status,
                'to_status' => $history->to_status,
                'note' => $history->note,
                'changed_by' => $history->user?->name,
                'created_at' => $history->created_at,
            ])->values()),
        ];
    }
}
