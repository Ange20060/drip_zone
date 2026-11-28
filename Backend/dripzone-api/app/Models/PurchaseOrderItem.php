<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PurchaseOrderItem extends Model
{
    protected $fillable = ['purchase_order_id', 'variant_id', 'quantity', 'received_quantity', 'unit_cost_xof'];
    protected $casts = ['quantity' => 'integer', 'received_quantity' => 'integer', 'unit_cost_xof' => 'integer'];

    public function variant(): BelongsTo { return $this->belongsTo(ProductVariant::class, 'variant_id'); }
}
