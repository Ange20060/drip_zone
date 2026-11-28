<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
  /**
   * Run the migrations.
   */
  public function up(): void
  {
    Schema::create('media', function (Blueprint $t) {
      $t->id();
      $t->string('disk')->default('media');
      $t->string('base_path');            // dossier contenant lg/md/thumb
      $t->string('original_name');
      $t->string('folder')->nullable()->index();
      $t->string('alt')->nullable();
      $t->unsignedInteger('width');
      $t->unsignedInteger('height');
      $t->unsignedBigInteger('size_bytes'); // taille cumulée des fichiers stockés
      $t->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
      $t->timestamps();
    });
    if (DB::connection()->getDriverName() === 'pgsql') {
      DB::statement('ALTER TABLE media ENABLE ROW LEVEL SECURITY');
    }

    Schema::table('product_images', function (Blueprint $t) {
      $t->foreignId('media_id')->nullable()->after('variant_id')->constrained('media')->restrictOnDelete();
      $t->dropColumn('path');
      $t->unique(['product_id', 'media_id']);
    });

    // Nettoyage Phase 04 : la disponibilité est calculée depuis le stock
    Schema::table('products', fn(Blueprint $t) => $t->dropColumn('availability_mode'));
  }

  public function down(): void
  {
    Schema::table('products', fn(Blueprint $t) => $t->string('availability_mode')->default('in_stock'));
    Schema::table('product_images', function (Blueprint $t) {
      $t->dropUnique(['product_id', 'media_id']);
      $t->dropConstrainedForeignId('media_id');
      $t->string('path')->default('');
    });
    Schema::dropIfExists('media');
  }
};
