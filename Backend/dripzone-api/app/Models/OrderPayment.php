<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderPayment extends Model
{
    protected $fillable = [
        'order_id', 'method', 'amount_xof', 'paid_at', 'reference',
        'idempotency_key', 'statement_verified_at', 'verified_by',
    ];

    protected function casts(): array
    {
        return [
            'order_id' => 'integer',
            'amount_xof' => 'integer',
            'paid_at' => 'date',
            'statement_verified_at' => 'datetime',
        ];
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function verifier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }
}
