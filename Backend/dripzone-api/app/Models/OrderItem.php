<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderItem extends Model
{
    protected $fillable = [
        'order_id', 'variant_id', 'product_name', 'sku', 'size', 'color',
        'quantity', 'unit_price_xof', 'subtotal_xof',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'unit_price_xof' => 'integer',
            'subtotal_xof' => 'integer',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class);
    }
}
