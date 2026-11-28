<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\Control\{BrandController, CategoryController, MediaController, ProductController, ProductImageController, VariantController, SupplierController, PurchaseOrderController, InventoryController};
use App\Http\Controllers\Api\V1\Store\CatalogController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
  Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:login');

  // Boutique publique
  Route::prefix('store')->middleware('throttle:api')->group(function () {
    Route::get('products', [CatalogController::class, 'index']);
    Route::get('products/{slug}', [CatalogController::class, 'show']);
    Route::get('brands', [CatalogController::class, 'brands']);
    Route::get('categories', [CatalogController::class, 'categories']);
    Route::get('facets', [CatalogController::class, 'facets']);
  });

  Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () {
    Route::post('auth/logout', [AuthController::class, 'logout']);
    Route::get('auth/me', [AuthController::class, 'me']);

    Route::prefix('control')->middleware('role:owner')->group(function () {
      Route::get('ping', fn() => response()->json(['ok' => true]));

      Route::apiResource('brands', BrandController::class)->except('show');
      Route::apiResource('categories', CategoryController::class)->except('show');
      Route::apiResource('products', ProductController::class);
      Route::post('products/{product}/variants', [VariantController::class, 'store']);
      Route::match(['put', 'patch'], 'variants/{variant}', [VariantController::class, 'update']);
      Route::delete('variants/{variant}', [VariantController::class, 'destroy']);
      Route::get('media', [MediaController::class, 'index']);
      Route::post('media', [MediaController::class, 'store'])->middleware('throttle:uploads');
      Route::patch('media/{media}', [MediaController::class, 'update']);
      Route::delete('media/{media}', [MediaController::class, 'destroy']);

      Route::post('products/{product}/images', [ProductImageController::class, 'store']);
      Route::put('products/{product}/images/order', [ProductImageController::class, 'reorder']);
      Route::delete('product-images/{image}', [ProductImageController::class, 'destroy']);

      Route::apiResource('suppliers', SupplierController::class);
      Route::post('suppliers/{supplier}/products', [SupplierController::class, 'upsertProduct']);
      Route::delete('suppliers/{supplier}/products/{supplierProduct}', [SupplierController::class, 'destroyProduct']);

      Route::apiResource('purchase-orders', PurchaseOrderController::class)->except('destroy');
      Route::post('purchase-orders/{purchaseOrder}/place', [PurchaseOrderController::class, 'place']);
      Route::post('purchase-orders/{purchaseOrder}/cancel', [PurchaseOrderController::class, 'cancel']);
      Route::post('purchase-orders/{purchaseOrder}/close', [PurchaseOrderController::class, 'close']);
      Route::post('purchase-orders/{purchaseOrder}/payments', [PurchaseOrderController::class, 'addPayment']);
      Route::post('purchase-orders/{purchaseOrder}/receipts', [PurchaseOrderController::class, 'receive']);

      Route::get('inventory', [InventoryController::class, 'index']);
      Route::get('inventory/movements', [InventoryController::class, 'movements']);
      Route::get('inventory/alerts', [InventoryController::class, 'alerts']);
      Route::post('inventory/adjustments', [InventoryController::class, 'adjust']);
      Route::patch('inventory/{inventory}/threshold', [InventoryController::class, 'threshold']);

    });
  });
});
