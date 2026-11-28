<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;


return new class extends Migration
{
  /**
   * Run the migrations.
   */
  public function up(): void
  {
    if (! Schema::hasTable('suppliers')) {
      Schema::create('suppliers', function (Blueprint $t) {
      $t->id();
      $t->string('name');
      $t->string('contact_name')->nullable();
      $t->string('phone', 30)->nullable();
      $t->string('email')->nullable();
      $t->string('address')->nullable();
      $t->string('country', 60)->nullable();
      $t->text('notes')->nullable();
      $t->boolean('is_active')->default(true);
      $t->timestamps();
      $t->softDeletes();
      });
    }

    if (! Schema::hasTable('supplier_products')) {
      Schema::create('supplier_products', function (Blueprint $t) {
      $t->id();
      $t->foreignId('supplier_id')->constrained()->cascadeOnDelete();
      $t->foreignId('variant_id')->constrained('product_variants')->cascadeOnDelete();
      $t->string('supplier_sku', 64)->nullable();
      $t->unsignedBigInteger('unit_cost_xof');
      $t->unsignedSmallInteger('lead_days')->nullable();
      $t->timestamps();
      $t->unique(['supplier_id', 'variant_id']);
      });
    }

    if (! Schema::hasTable('purchase_orders')) {
      Schema::create('purchase_orders', function (Blueprint $t) {
      $t->id();
      $t->string('reference')->nullable()->unique();
      $t->foreignId('supplier_id')->constrained()->restrictOnDelete();
      $t->string('status')->default('draft'); // draft|ordered|partially_received|received|closed|canceled
      $t->date('expected_at')->nullable();
      $t->timestamp('ordered_at')->nullable();
      $t->timestamp('closed_at')->nullable();
      $t->timestamp('canceled_at')->nullable();
      $t->text('note')->nullable();
      $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
      $t->timestamps();
      $t->index('status');
      });
    }

    if (! Schema::hasTable('purchase_order_items')) {
      Schema::create('purchase_order_items', function (Blueprint $t) {
      $t->id();
      $t->foreignId('purchase_order_id')->constrained()->cascadeOnDelete();
      $t->foreignId('variant_id')->constrained('product_variants')->restrictOnDelete();
      $t->unsignedInteger('quantity');
      $t->unsignedInteger('received_quantity')->default(0);
      $t->unsignedBigInteger('unit_cost_xof');
      $t->timestamps();
      $t->unique(['purchase_order_id', 'variant_id']);
      });
      DB::statement('ALTER TABLE purchase_order_items ADD CONSTRAINT chk_po_received CHECK (received_quantity <= quantity)');
    }

    if (! Schema::hasTable('purchase_order_payments')) {
      Schema::create('purchase_order_payments', function (Blueprint $t) {
      $t->id();
      $t->foreignId('purchase_order_id')->constrained()->cascadeOnDelete();
      $t->unsignedBigInteger('amount_xof');
      $t->date('paid_at');
      $t->string('method', 40)->nullable();   // espèces, mobile money, virement...
      $t->string('reference', 120)->nullable();
      $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
      $t->timestamps();
      });
    }

    if (! Schema::hasTable('goods_receipts')) {
      Schema::create('goods_receipts', function (Blueprint $t) {
      $t->id();
      $t->foreignId('purchase_order_id')->constrained()->restrictOnDelete();
      $t->string('idempotency_key', 100)->unique();
      $t->timestamp('received_at')->useCurrent();
      $t->text('note')->nullable();
      $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
      $t->timestamps();
      });
    }

    if (! Schema::hasTable('goods_receipt_items')) {
      Schema::create('goods_receipt_items', function (Blueprint $t) {
      $t->id();
      $t->foreignId('goods_receipt_id')->constrained()->cascadeOnDelete();
      $t->foreignId('purchase_order_item_id')->constrained()->restrictOnDelete();
      $t->unsignedInteger('quantity');
      $t->timestamps();
      });
    }

    if (DB::connection()->getDriverName() === 'pgsql') {
      foreach (
        [
          'suppliers',
          'supplier_products',
          'purchase_orders',
          'purchase_order_items',
          'purchase_order_payments',
          'goods_receipts',
          'goods_receipt_items'
        ] as $table
      ) {
        DB::statement("ALTER TABLE {$table} ENABLE ROW LEVEL SECURITY");
      }
    }
  }

  /**
   * Reverse the migrations.
   */
  public function down(): void
  {
    foreach (
      [
        'goods_receipt_items',
        'goods_receipts',
        'purchase_order_payments',
        'purchase_order_items',
        'purchase_orders',
        'supplier_products',
        'suppliers'
      ] as $t
    ) {
      Schema::dropIfExists($t);
    }
  }
};
