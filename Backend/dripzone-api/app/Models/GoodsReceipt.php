<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GoodsReceipt extends Model
{
    protected $fillable = ['purchase_order_id', 'idempotency_key', 'received_at', 'note', 'created_by'];
    protected $casts = ['received_at' => 'datetime'];

    public function items(): HasMany { return $this->hasMany(GoodsReceiptItem::class); }
}
