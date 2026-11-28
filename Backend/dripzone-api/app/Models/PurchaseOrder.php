<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\{BelongsTo, HasMany};

class PurchaseOrder extends Model
{
    protected $fillable = ['reference', 'supplier_id', 'status', 'expected_at', 'ordered_at', 'closed_at', 'canceled_at', 'note', 'created_by'];
    protected $casts = [
        'expected_at' => 'date', 'ordered_at' => 'datetime',
        'closed_at' => 'datetime', 'canceled_at' => 'datetime',
    ];

    public function supplier(): BelongsTo { return $this->belongsTo(Supplier::class)->withTrashed(); }
    public function items(): HasMany { return $this->hasMany(PurchaseOrderItem::class); }
    public function payments(): HasMany { return $this->hasMany(PurchaseOrderPayment::class); }
    public function receipts(): HasMany { return $this->hasMany(GoodsReceipt::class); }

    public function totalXof(): int
    {
        return (int) $this->items->sum(fn ($i) => $i->quantity * $i->unit_cost_xof);
    }

    public function paidXof(): int
    {
        return (int) $this->payments->sum('amount_xof');
    }
}
