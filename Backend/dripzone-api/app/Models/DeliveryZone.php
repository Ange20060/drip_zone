<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DeliveryZone extends Model
{
    protected $fillable = ['name', 'city', 'fee_xof', 'is_active', 'notes'];

    protected function casts(): array
    {
        return ['fee_xof' => 'integer', 'is_active' => 'boolean'];
    }
}
