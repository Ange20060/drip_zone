<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductImage extends Model
{
    protected $fillable = ['product_id', 'variant_id', 'media_id', 'alt', 'position'];

    public function media(): BelongsTo { return $this->belongsTo(Media::class); }
    public function product(): BelongsTo { return $this->belongsTo(Product::class); }
}
