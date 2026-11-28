<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
  /**
   * Run the migrations.
   */
  public function up(): void
  {
    Schema::table('inventory_movements', function (Blueprint $t) {
      $t->string('reason', 40)->nullable()->after('type');
      $t->index(['variant_id', 'created_at']);
    });
  }


  /**
   * Reverse the migrations.
   */
  public function down(): void
  {
    Schema::table('inventory_movements', function (Blueprint $t) {
      $t->dropIndex(['variant_id', 'created_at']);
      $t->dropColumn('reason');
    });
  }
};
