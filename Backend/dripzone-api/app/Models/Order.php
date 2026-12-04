<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    public const STATUS_NEW = 'new';
    public const STATUS_CONFIRMED = 'confirmed';
    public const STATUS_PREPARING = 'preparing';
    public const STATUS_SHIPPED = 'shipped';
    public const STATUS_DELIVERED = 'delivered';
    public const STATUS_CANCELED = 'canceled';

    protected $fillable = [
        'reference', 'customer_id', 'source', 'status', 'delivery_address',
        'delivery_city', 'delivery_instructions', 'subtotal_xof', 'delivery_fee_xof',
        'total_xof', 'idempotency_key', 'delivered_at', 'canceled_at', 'created_by',
        'promo_code_id', 'discount_xof',
    ];

    protected function casts(): array
    {
        return [
            'subtotal_xof' => 'integer',
            'delivery_fee_xof' => 'integer',
            'total_xof' => 'integer',
            'discount_xof' => 'integer',
            'delivered_at' => 'datetime',
            'canceled_at' => 'datetime',
        ];
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function statusHistory(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->latest('id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(OrderPayment::class);
    }

    public function promoCode(): BelongsTo
    {
        return $this->belongsTo(PromoCode::class);
    }
}
