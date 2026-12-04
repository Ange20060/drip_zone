<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('order_payments')) {
            Schema::create('order_payments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('order_id')->constrained()->restrictOnDelete();
                $table->string('method', 40)->default('bank_transfer');
                $table->unsignedBigInteger('amount_xof');
                $table->date('paid_at');
                $table->string('reference', 120)->unique();
                $table->string('idempotency_key', 100)->unique();
                $table->timestamp('statement_verified_at');
                $table->foreignId('verified_by')->constrained('users')->restrictOnDelete();
                $table->timestamps();
                $table->index('paid_at');
            });
        }

        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement('ALTER TABLE order_payments ENABLE ROW LEVEL SECURITY');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('order_payments');
    }
};
