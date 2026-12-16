<?php
namespace App\Queries;

use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;

class ProductCatalogQuery
{
    public function __construct(private array $f) {}

    public function build(): Builder
    {
        $f = $this->f;
        $activeVariants = fn ($v) => $v->where('is_active', true);

        $q = Product::query()
            ->published()
            ->with([
                'brand:id,name,slug',
                'category:id,name,slug',
                'images.media',
                'variants' => fn ($v) => $v->where('is_active', true)->with('inventory'),
            ])
            ->withMin(['variants as min_price' => $activeVariants], 'price_xof');

        if (! empty($f['q'])) {
            $term = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $f['q']) . '%';
            $search = fn ($builder, string $column) => $builder->whereRaw(
                "LOWER({$column}) LIKE LOWER(?) ESCAPE '!'",
                [$term],
            );
            $q->where(fn ($w) => $search($w, 'name')
                ->orWhereHas('brand', fn ($b) => $search($b, 'name'))
                ->orWhereHas('variants', fn ($v) => $search($v, 'sku')));
        }

        if (! empty($f['category'])) {
            $slug = $f['category'];
            $q->whereHas('category', fn ($c) => $c->where(function ($match) use ($slug) {
                $match->where('slug', $slug)
                    ->orWhereHas('parent', fn ($p) => $p->where('slug', $slug));
            }));
        }

        if (! empty($f['brand'])) {
            $q->whereHas('brand', fn ($b) => $b->whereIn('slug', $f['brand']));
        }

        if (! empty($f['featured'])) {
            $q->where('is_featured', true);
        }

        // Tous les filtres de variante s'appliquent à la MÊME variante
        $needsVariantFilter = collect(['price_min', 'price_max', 'size', 'color', 'availability'])
            ->contains(fn ($k) => ! empty($f[$k]) || (($f[$k] ?? null) === 0));

        if ($needsVariantFilter) {
            $q->whereHas('variants', function ($v) use ($f) {
                $v->where('is_active', true);

                if (isset($f['price_min'])) $v->where('price_xof', '>=', $f['price_min']);
                if (isset($f['price_max'])) $v->where('price_xof', '<=', $f['price_max']);
                if (! empty($f['size'])) $v->whereIn('size', $f['size']);
                if (! empty($f['color'])) $v->whereIn('color', $f['color']);

                if (($f['availability'] ?? null) === 'in_stock') {
                    $v->whereIn('id', $this->inStockVariantIds());
                } elseif (($f['availability'] ?? null) === 'pre_order') {
                    $v->where('is_preorderable', true)->whereNotIn('id', $this->inStockVariantIds());
                }
            });
        }

        match ($f['sort'] ?? 'newest') {
            'price_asc' => $q->orderBy('min_price')->orderBy('id'),
            'price_desc' => $q->orderByDesc('min_price')->orderBy('id'),
            'name' => $q->orderBy('name')->orderBy('id'),
            default => $q->orderByDesc('published_at')->orderByDesc('id'),
        };

        return $q;
    }

    private function inStockVariantIds(): \Closure
    {
        return fn (QueryBuilder $sub) => $sub->select('variant_id')
            ->from('inventory')
            ->groupBy('variant_id')
            ->havingRaw('SUM(quantity_on_hand - quantity_reserved) > 0');
    }
}
