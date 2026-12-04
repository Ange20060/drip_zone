<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('promo_codes')) {
            Schema::create('promo_codes', function (Blueprint $table) {
                $table->id();
                $table->string('code', 32)->unique();
                $table->string('type', 20);
                $table->unsignedBigInteger('value');
                $table->unsignedBigInteger('minimum_subtotal_xof')->nullable();
                $table->unsignedInteger('usage_limit')->nullable();
                $table->unsignedInteger('used_count')->default(0);
                $table->timestamp('starts_at')->nullable();
                $table->timestamp('ends_at')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
                $table->index(['is_active', 'starts_at', 'ends_at']);
            });
        }

        if (! Schema::hasColumn('orders', 'promo_code_id')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->foreignId('promo_code_id')->nullable()->constrained()->nullOnDelete();
            });
        }
        if (! Schema::hasColumn('orders', 'discount_xof')) {
            Schema::table('orders', function (Blueprint $table) {
                $table->unsignedBigInteger('discount_xof')->default(0);
            });
        }

        if (! Schema::hasTable('store_settings')) {
            Schema::create('store_settings', function (Blueprint $table) {
                $table->id();
                $table->string('store_name', 120)->default('DRIP ZONE');
                $table->string('tagline', 180)->default('Fais parler ton drip');
                $table->string('phone', 30)->nullable();
                $table->string('email')->nullable();
                $table->text('address')->nullable();
                $table->timestamps();
            });
        }
        DB::table('store_settings')->insertOrIgnore([
            'id' => 1,
            'store_name' => 'DRIP ZONE',
            'tagline' => 'Fais parler ton drip',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        if (! Schema::hasTable('delivery_zones')) {
            Schema::create('delivery_zones', function (Blueprint $table) {
                $table->id();
                $table->string('name', 120)->unique();
                $table->string('city', 120)->nullable();
                $table->unsignedBigInteger('fee_xof')->default(0);
                $table->boolean('is_active')->default(true);
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        if (DB::connection()->getDriverName() === 'pgsql') {
            foreach (['promo_codes', 'store_settings', 'delivery_zones'] as $table) {
                DB::statement("ALTER TABLE {$table} ENABLE ROW LEVEL SECURITY");
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('delivery_zones');
        Schema::dropIfExists('store_settings');
        if (Schema::hasColumn('orders', 'promo_code_id')) {
            Schema::table('orders', fn (Blueprint $table) => $table->dropConstrainedForeignId('promo_code_id'));
        }
        if (Schema::hasColumn('orders', 'discount_xof')) {
            Schema::table('orders', fn (Blueprint $table) => $table->dropColumn('discount_xof'));
        }
        Schema::dropIfExists('promo_codes');
    }
};
