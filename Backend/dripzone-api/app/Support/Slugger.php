<?php
namespace App\Support;

use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Slugger
{
    public static function unique(string $model, string $base, ?int $ignoreId = null): string
    {
        $slug = Str::slug($base) ?: 'item';
        $candidate = $slug;
        $i = 2;

        while (self::exists($model, $candidate, $ignoreId)) {
            $candidate = "{$slug}-{$i}";
            $i++;
        }

        return $candidate;
    }

    private static function exists(string $model, string $slug, ?int $ignoreId): bool
    {
        $q = $model::query();
        if (in_array(SoftDeletes::class, class_uses_recursive($model), true)) {
            $q->withTrashed(); // l'unicité en base inclut les lignes supprimées
        }

        return $q->when($ignoreId, fn ($q) => $q->whereKeyNot($ignoreId))
            ->where('slug', $slug)->exists();
    }
}
