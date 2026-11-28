<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PurchaseOrderPayment extends Model
{
    protected $fillable = ['purchase_order_id', 'amount_xof', 'paid_at', 'method', 'reference', 'created_by'];
    protected $casts = ['amount_xof' => 'integer', 'paid_at' => 'date'];
}
