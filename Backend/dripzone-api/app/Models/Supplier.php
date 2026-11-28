<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Supplier extends Model
{
    use SoftDeletes;

    protected $fillable = ['name', 'contact_name', 'phone', 'email', 'address', 'country', 'notes', 'is_active'];
    protected $casts = ['is_active' => 'boolean'];

    public function products(): HasMany { return $this->hasMany(SupplierProduct::class); }
    public function purchaseOrders(): HasMany { return $this->hasMany(PurchaseOrder::class); }
}
