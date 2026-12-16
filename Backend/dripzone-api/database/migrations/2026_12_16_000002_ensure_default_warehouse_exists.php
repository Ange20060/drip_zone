<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::table('warehouses')->where('is_default', true)->exists()) return;

        $firstWarehouse = DB::table('warehouses')->orderBy('id')->first();
        if ($firstWarehouse) {
            DB::table('warehouses')->where('id', $firstWarehouse->id)->update(['is_default' => true]);
            return;
        }

        DB::table('warehouses')->insert([
            'name' => 'Stock principal',
            'is_default' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        // The warehouse can already contain inventory; keep it when rolling back.
    }
};
