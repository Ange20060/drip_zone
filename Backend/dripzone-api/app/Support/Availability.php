<?php
namespace App\Support;

use App\Models\ProductVariant;
use Illuminate\Support\Collection;

class Availability
{
    public static function quantity(ProductVariant $v): int
    {
        return (int) $v->inventory->sum(fn ($i) => $i->quantity_on_hand - $i->quantity_reserved);
    }

    public static function variant(ProductVariant $v): string
    {
        if (self::quantity($v) > 0) return 'in_stock';

        return $v->is_preorderable ? 'pre_order' : 'unavailable';
    }

    /** Statut boutique : tout produit publié peut être commandé, le stock reste géré séparément. */
    public static function storefrontVariant(ProductVariant $v): string
    {
        if (self::quantity($v) > 0) return 'in_stock';
        if ($v->is_preorderable && $v->preorder_lead_days) return 'pre_order';

        return 'available';
    }

    public static function product(Collection $variants): string
    {
        if ($variants->isEmpty()) return 'unavailable';

        $states = $variants->map(fn ($v) => self::storefrontVariant($v))->unique();
        $stock = $states->contains('in_stock');
        $pre = $states->contains('pre_order');

        return match (true) {
            $stock && $pre => 'hybrid',
            $stock => 'in_stock',
            $states->contains('available') => 'available',
            $pre => 'pre_order',
            default => 'unavailable',
        };
    }
}
