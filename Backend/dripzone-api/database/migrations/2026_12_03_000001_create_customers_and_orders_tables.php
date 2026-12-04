<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('customers')) {
            Schema::create('customers', function (Blueprint $table) {
                $table->id();
                $table->string('name', 150);
                $table->string('phone', 30)->index();
                $table->string('email')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('orders')) {
            Schema::create('orders', function (Blueprint $table) {
                $table->id();
                $table->string('reference')->nullable()->unique();
                $table->foreignId('customer_id')->constrained()->restrictOnDelete();
                $table->string('source', 20);
                $table->string('status', 30)->default('new');
                $table->text('delivery_address');
                $table->string('delivery_city', 120)->nullable();
                $table->text('delivery_instructions')->nullable();
                $table->unsignedBigInteger('subtotal_xof');
                $table->unsignedBigInteger('delivery_fee_xof')->nullable();
                $table->unsignedBigInteger('total_xof');
                $table->string('idempotency_key')->nullable()->unique();
                $table->timestamp('delivered_at')->nullable();
                $table->timestamp('canceled_at')->nullable();
                $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
                $table->index(['status', 'created_at']);
                $table->index(['customer_id', 'created_at']);
            });
        }

        if (! Schema::hasTable('order_items')) {
            Schema::create('order_items', function (Blueprint $table) {
                $table->id();
                $table->foreignId('order_id')->constrained()->cascadeOnDelete();
                $table->foreignId('variant_id')->nullable()->constrained('product_variants')->nullOnDelete();
                $table->string('product_name', 180);
                $table->string('sku', 64);
                $table->string('size', 20)->nullable();
                $table->string('color', 40)->nullable();
                $table->unsignedInteger('quantity');
                $table->unsignedBigInteger('unit_price_xof');
                $table->unsignedBigInteger('subtotal_xof');
                $table->timestamps();
                $table->index('variant_id');
            });
        }

        if (! Schema::hasTable('order_status_histories')) {
            Schema::create('order_status_histories', function (Blueprint $table) {
                $table->id();
                $table->foreignId('order_id')->constrained()->cascadeOnDelete();
                $table->string('from_status', 30)->nullable();
                $table->string('to_status', 30);
                $table->text('note')->nullable();
                $table->foreignId('changed_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('created_at')->useCurrent();
                $table->index(['order_id', 'created_at']);
            });
        }

        if (DB::getDriverName() === 'pgsql') {
            foreach (['customers', 'orders', 'order_items', 'order_status_histories'] as $table) {
                DB::statement("ALTER TABLE {$table} ENABLE ROW LEVEL SECURITY");
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('stock_reservations') && Schema::hasTable('order_items')) {
            DB::table('stock_reservations')->whereIn(
                'order_item_id',
                DB::table('order_items')->select('id'),
            )->update(['order_item_id' => null]);
        }

        Schema::dropIfExists('order_status_histories');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('customers');
    }
};
