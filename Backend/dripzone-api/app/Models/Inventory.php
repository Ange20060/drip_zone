<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Inventory extends Model
{
    protected $table = 'inventory';
    protected $fillable = ['variant_id', 'warehouse_id', 'quantity_on_hand', 'quantity_reserved', 'low_stock_threshold'];

    public function variant(): BelongsTo { return $this->belongsTo(ProductVariant::class, 'variant_id'); }
    public function available(): int { return $this->quantity_on_hand - $this->quantity_reserved; }
}
