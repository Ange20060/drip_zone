<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\{BelongsTo, HasMany};

class ProductVariant extends Model
{
    protected $fillable = [
        'product_id', 'sku', 'size', 'color', 'price_xof', 'cost_xof',
        'is_preorderable', 'preorder_lead_days', 'is_active',
    ];
    protected $casts = [
        'price_xof' => 'integer',
        'cost_xof' => 'integer',
        'is_preorderable' => 'boolean',
        'is_active' => 'boolean',
    ];

    public function product(): BelongsTo { return $this->belongsTo(Product::class); }
    public function inventory(): HasMany { return $this->hasMany(Inventory::class, 'variant_id'); }

    /** Stock réellement vendable (sur place - réservé), tous entrepôts. */
    public function availableQuantity(): int
    {
        return (int) $this->inventory()
            ->selectRaw('COALESCE(SUM(quantity_on_hand - quantity_reserved), 0) AS qty')
            ->value('qty');
    }

    /** in_stock | pre_order | unavailable */
    public function availability(): string
    {
        if ($this->availableQuantity() > 0) return 'in_stock';
        return $this->is_preorderable ? 'pre_order' : 'unavailable';
    }
}
