<?php

namespace App\Services;

use App\Exceptions\InsufficientStockException;
use App\Models\{Inventory, InventoryMovement, StockReservation, Warehouse};
use Illuminate\Support\Facades\DB;

class InventoryService
{
  /**
   * Réception de marchandise : idempotente via $idempotencyKey
   * (ex. "goods_receipt:42"). Rejouée, elle ne rajoute rien.
   */
  public function receive(
    int $variantId,
    int $quantity,
    string $idempotencyKey,
    ?int $warehouseId = null,
    ?string $referenceType = null,
    ?int $referenceId = null,
    ?int $userId = null,
  ): InventoryMovement {
    if ($quantity <= 0) {
      throw new \InvalidArgumentException('La quantité reçue doit être positive.');
    }
    $warehouseId ??= Warehouse::default()->id;

    return DB::transaction(function () use ($variantId, $quantity, $idempotencyKey, $warehouseId, $referenceType, $referenceId, $userId) {
      if ($existing = InventoryMovement::where('idempotency_key', $idempotencyKey)->first()) {
        return $existing;
      }

      $inv = $this->lockedInventory($variantId, $warehouseId);
      $inv->increment('quantity_on_hand', $quantity);

      return InventoryMovement::create([
        'variant_id' => $variantId,
        'warehouse_id' => $warehouseId,
        'type' => 'receipt',
        'quantity' => $quantity,
        'reference_type' => $referenceType,
        'reference_id' => $referenceId,
        'idempotency_key' => $idempotencyKey,
        'created_by' => $userId,
      ]);
    });
  }

  /** Réserve du stock pour un article de commande. */
  public function reserve(
    int $variantId,
    int $quantity,
    ?int $orderItemId = null,
    int $ttlMinutes = 1440,
    ?int $warehouseId = null,
  ): StockReservation {
    $warehouseId ??= Warehouse::default()->id;

    return DB::transaction(function () use ($variantId, $quantity, $orderItemId, $ttlMinutes, $warehouseId) {
      $inv = $this->lockedInventory($variantId, $warehouseId);

      if ($inv->available() < $quantity) {
        throw new InsufficientStockException($variantId, $quantity, max(0, $inv->available()));
      }
      $inv->increment('quantity_reserved', $quantity);

      return StockReservation::create([
        'variant_id' => $variantId,
        'warehouse_id' => $warehouseId,
        'order_item_id' => $orderItemId,
        'quantity' => $quantity,
        'status' => 'active',
        'expires_at' => now()->addMinutes($ttlMinutes),
      ]);
    });
  }

  /** Libère une réservation (annulation, expiration). Sans effet si déjà traitée. */
  public function release(StockReservation $reservation, string $status = 'released'): void
  {
    DB::transaction(function () use ($reservation, $status) {
      $res = StockReservation::lockForUpdate()->find($reservation->id);
      if (! $res || $res->status !== 'active') return;

      $inv = $this->lockedInventory($res->variant_id, $res->warehouse_id);
      $inv->decrement('quantity_reserved', $res->quantity);
      $res->update(['status' => $status]);
    });
  }

  /** Consomme la réservation à la livraison : sort le stock physique. */
  public function consume(StockReservation $reservation, ?int $userId = null): ?InventoryMovement
  {
    return DB::transaction(function () use ($reservation, $userId) {
      $res = StockReservation::lockForUpdate()->find($reservation->id);
      if (! $res || $res->status !== 'active') return null;

      $inv = $this->lockedInventory($res->variant_id, $res->warehouse_id);
      $inv->decrement('quantity_reserved', $res->quantity);
      $inv->decrement('quantity_on_hand', $res->quantity);
      $res->update(['status' => 'consumed']);

      return InventoryMovement::create([
        'variant_id' => $res->variant_id,
        'warehouse_id' => $res->warehouse_id,
        'type' => 'sale',
        'quantity' => -$res->quantity,
        'reference_type' => StockReservation::class,
        'reference_id' => $res->id,
        'idempotency_key' => "sale:reservation:{$res->id}",
        'created_by' => $userId,
      ]);
    });
  }

  /** Correction par mouvement compensatoire (jamais de modification). */
  public function reverse(InventoryMovement $movement, string $note, ?int $userId = null): InventoryMovement
  {
    return DB::transaction(function () use ($movement, $note, $userId) {
      $key = "reversal:{$movement->id}";
      if ($existing = InventoryMovement::where('idempotency_key', $key)->first()) {
        return $existing;
      }

      $inv = $this->lockedInventory($movement->variant_id, $movement->warehouse_id);
      $newOnHand = $inv->quantity_on_hand - $movement->quantity;
      if ($newOnHand < $inv->quantity_reserved) {
        throw new InsufficientStockException($movement->variant_id, abs($movement->quantity), $inv->available());
      }
      $inv->update(['quantity_on_hand' => $newOnHand]);

      return InventoryMovement::create([
        'variant_id' => $movement->variant_id,
        'warehouse_id' => $movement->warehouse_id,
        'type' => 'reversal',
        'quantity' => -$movement->quantity,
        'reverses_movement_id' => $movement->id,
        'idempotency_key' => $key,
        'note' => $note,
        'created_by' => $userId,
      ]);
    });
  }

  /**
   * Ajustement manuel signé (+ ou -), idempotent.
   * Retourne le mouvement ; ->wasRecentlyCreated vaut false en cas de rejeu.
   */
  public function adjust(
    int $variantId,
    int $delta,
    string $reason,
    ?string $note,
    string $idempotencyKey,
    ?int $warehouseId = null,
    ?int $userId = null,
  ): InventoryMovement {
    if ($delta === 0) {
      throw new \InvalidArgumentException('Un ajustement ne peut pas être nul.');
    }
    $warehouseId ??= Warehouse::default()->id;
    $key = "adjustment:{$idempotencyKey}";

    return DB::transaction(function () use ($variantId, $delta, $reason, $note, $key, $warehouseId, $userId) {
      if ($existing = InventoryMovement::where('idempotency_key', $key)->first()) {
        return $existing;
      }

      $inv = $this->lockedInventory($variantId, $warehouseId);
      $newOnHand = $inv->quantity_on_hand + $delta;

      // On ne peut pas descendre sous le stock déjà promis à des clients
      if ($newOnHand < $inv->quantity_reserved) {
        throw new InsufficientStockException($variantId, abs($delta), $inv->available());
      }
      $inv->update(['quantity_on_hand' => $newOnHand]);

      return InventoryMovement::create([
        'variant_id' => $variantId,
        'warehouse_id' => $warehouseId,
        'type' => 'adjustment',
        'reason' => $reason,
        'quantity' => $delta,
        'note' => $note,
        'idempotency_key' => $key,
        'created_by' => $userId,
      ]);
    });
  }

  private function lockedInventory(int $variantId, int $warehouseId): Inventory
  {
    Inventory::firstOrCreate(
      ['variant_id' => $variantId, 'warehouse_id' => $warehouseId],
      ['quantity_on_hand' => 0, 'quantity_reserved' => 0],
    );

    return Inventory::where('variant_id', $variantId)
      ->where('warehouse_id', $warehouseId)
      ->lockForUpdate()
      ->firstOrFail();
  }
}
