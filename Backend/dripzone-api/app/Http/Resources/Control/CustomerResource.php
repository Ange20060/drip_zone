<?php

namespace App\Http\Resources\Control;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CustomerResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'phone' => $this->phone,
            'email' => $this->email,
            'notes' => $this->notes,
            'orders_count' => $this->whenCounted('orders'),
            'last_order_at' => $this->orders_max_created_at,
            'created_at' => $this->created_at,
            'orders' => OrderResource::collection($this->whenLoaded('orders')),
        ];
    }
}
