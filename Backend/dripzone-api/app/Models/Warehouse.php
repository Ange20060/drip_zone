<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class Warehouse extends Model
{
    protected $fillable = ['name', 'is_default'];
    protected $casts = ['is_default' => 'boolean'];

    public static function default(): self
    {
        if ($warehouse = static::where('is_default', true)->first()) return $warehouse;

        return DB::transaction(function () {
            if ($warehouse = static::where('is_default', true)->lockForUpdate()->first()) return $warehouse;

            if ($warehouse = static::query()->lockForUpdate()->first()) {
                $warehouse->update(['is_default' => true]);
                return $warehouse->fresh();
            }

            return static::create(['name' => 'Stock principal', 'is_default' => true]);
        });
    }
}
