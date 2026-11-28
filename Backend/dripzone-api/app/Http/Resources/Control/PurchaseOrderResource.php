<?php
namespace App\Http\Resources\Control;

use Illuminate\Http\Resources\Json\JsonResource;

class PurchaseOrderResource extends JsonResource
{
    public function toArray($request): array
    {
        $total = $this->totalXof();
        $paid = $this->paidXof();

        return [
            'id' => $this->id,
            'reference' => $this->reference,
            'status' => $this->status,
            'supplier' => ['id' => $this->supplier->id, 'name' => $this->supplier->name],
            'expected_at' => $this->expected_at?->toDateString(),
            'ordered_at' => $this->ordered_at,
            'closed_at' => $this->closed_at,
            'note' => $this->note,
            'total_xof' => $total,
            'paid_xof' => $paid,
            'balance_xof' => $total - $paid,
            'items' => $this->items->map(fn ($i) => [
                'id' => $i->id,
                'variant_id' => $i->variant_id,
                'sku' => $i->variant->sku,
                'product' => $i->variant->product->name,
                'size' => $i->variant->size,
                'color' => $i->variant->color,
                'quantity' => $i->quantity,
                'received_quantity' => $i->received_quantity,
                'remaining_quantity' => $i->quantity - $i->received_quantity,
                'unit_cost_xof' => $i->unit_cost_xof,
            ])->values(),
            'payments' => $this->payments->map->only(['id', 'amount_xof', 'paid_at', 'method', 'reference'])->values(),
            'receipts' => $this->receipts->map(fn ($r) => [
                'id' => $r->id,
                'received_at' => $r->received_at,
                'note' => $r->note,
                'items' => $r->items->map->only(['purchase_order_item_id', 'quantity'])->values(),
            ])->values(),
        ];
    }
}
