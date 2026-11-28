<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StockReservation extends Model
{
    protected $fillable = ['variant_id', 'warehouse_id', 'order_item_id', 'quantity', 'status', 'expires_at'];
    protected $casts = ['expires_at' => 'datetime'];
}
