<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\Control\{ArchiveController, AuditLogController, BrandController, CategoryController, CustomerController, FinanceController, InventoryController, MediaController, OrderController, PaymentController, ProductController, ProductImageController, PromoCodeController, PurchaseOrderController, SettingsController, SupplierController, VariantController};
use App\Http\Controllers\Api\V1\Store\{CatalogController, OrderController as StoreOrderController, PromoCodeController as StorePromoCodeController};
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
    Route::post('orders', [StoreOrderController::class, 'store']);
    Route::post('promo-codes/validate', [StorePromoCodeController::class, 'validateCode']);
  });

  Route::middleware(['auth:sanctum', 'throttle:api'])->group(function () {
    Route::post('auth/logout', [AuthController::class, 'logout']);
    Route::get('auth/me', [AuthController::class, 'me']);

    Route::prefix('control')->middleware('role:owner')->group(function () {
      Route::get('ping', fn() => response()->json(['ok' => true]));
      Route::get('audit-logs', [AuditLogController::class, 'index']);
      Route::get('archive/products', [ArchiveController::class, 'products']);
      Route::post('archive/products/{product}/restore', [ArchiveController::class, 'restore']);
      Route::get('payments', [PaymentController::class, 'index']);
      Route::get('payments/outstanding', [PaymentController::class, 'outstanding']);
      Route::post('orders/{order}/bank-transfers', [PaymentController::class, 'bankTransfer']);
      Route::get('finance/summary', [FinanceController::class, 'summary']);
      Route::get('promo-codes', [PromoCodeController::class, 'index']);
      Route::post('promo-codes', [PromoCodeController::class, 'store']);
      Route::patch('promo-codes/{promoCode}', [PromoCodeController::class, 'update']);
      Route::delete('promo-codes/{promoCode}', [PromoCodeController::class, 'destroy']);
      Route::get('settings', [SettingsController::class, 'show']);
      Route::patch('settings/store', [SettingsController::class, 'updateStore']);
      Route::patch('settings/password', [SettingsController::class, 'updatePassword']);
      Route::post('delivery-zones', [SettingsController::class, 'storeZone']);
      Route::patch('delivery-zones/{deliveryZone}', [SettingsController::class, 'updateZone']);
      Route::delete('delivery-zones/{deliveryZone}', [SettingsController::class, 'destroyZone']);

      Route::apiResource('customers', CustomerController::class)->except('destroy');
      Route::get('orders', [OrderController::class, 'index']);
      Route::post('orders', [OrderController::class, 'store']);
      Route::get('orders/{order}', [OrderController::class, 'show']);
      Route::patch('orders/{order}/status', [OrderController::class, 'status']);
      Route::patch('orders/{order}/delivery-fee', [OrderController::class, 'deliveryFee']);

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
