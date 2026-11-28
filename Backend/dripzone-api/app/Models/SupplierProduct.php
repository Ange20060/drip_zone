<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SupplierProduct extends Model
{
    protected $fillable = ['supplier_id', 'variant_id', 'supplier_sku', 'unit_cost_xof', 'lead_days'];
    protected $casts = ['unit_cost_xof' => 'integer'];

    public function variant(): BelongsTo { return $this->belongsTo(ProductVariant::class, 'variant_id'); }
}
