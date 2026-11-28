<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use LogicException;

use Illuminate\Database\Eloquent\Relations\BelongsTo;


class InventoryMovement extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'variant_id', 'warehouse_id', 'type', 'reason', 'quantity', 'reference_type', 'reference_id',
        'reverses_movement_id', 'idempotency_key', 'note', 'created_by',
    ];

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Les mouvements de stock sont immuables : créer un mouvement compensatoire.'));
        static::deleting(fn () => throw new LogicException('Les mouvements de stock ne peuvent pas être supprimés.'));
    }

    public function variant(): BelongsTo
{
    return $this->belongsTo(ProductVariant::class, 'variant_id');
}
}
