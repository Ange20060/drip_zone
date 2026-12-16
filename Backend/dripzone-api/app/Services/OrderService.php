<?php

namespace App\Services;

use App\Exceptions\InsufficientStockException;
use App\Models\{AuditLog, Customer, Inventory, Order, OrderItem, OrderStatusHistory, ProductVariant, StockReservation, Warehouse};
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class OrderService
{
    private const TRANSITIONS = [
        Order::STATUS_NEW => [Order::STATUS_CONFIRMED, Order::STATUS_CANCELED],
        Order::STATUS_CONFIRMED => [Order::STATUS_PREPARING, Order::STATUS_CANCELED],
        Order::STATUS_PREPARING => [Order::STATUS_SHIPPED, Order::STATUS_CANCELED],
        Order::STATUS_SHIPPED => [Order::STATUS_DELIVERED],
        Order::STATUS_DELIVERED => [],
        Order::STATUS_CANCELED => [],
    ];

    public function __construct(
        private InventoryService $inventory,
        private PromoCodeService $promoCodes,
    ) {}

    /** @return array{0: Order, 1: bool} */
    public function create(array $data, string $source, ?int $userId = null): array
    {
        return DB::transaction(function () use ($data, $source, $userId) {
            $key = $data['idempotency_key'] ?? null;
            if ($key && ($existing = Order::where('idempotency_key', $key)->first())) {
                return [$existing->load(['customer', 'items', 'statusHistory.user']), false];
            }

            $customer = Customer::firstOrCreate(
                ['phone' => $data['customer_phone']],
                ['name' => $data['customer_name'], 'email' => $data['customer_email'] ?? null],
            );
            if ($customer->wasRecentlyCreated) {
                AuditLog::record('customer.created', $userId, ['source' => $source], $customer);
            }

            $warehouseId = Warehouse::default()->id;
            $lines = [];
            $subtotal = 0;

            foreach ($data['items'] as $index => $line) {
                $variant = ProductVariant::with('product')
                    ->whereKey($line['variant_id'])
                    ->where('is_active', true)
                    ->first();

                if (! $variant || ! $variant->product->is_active) {
                    throw ValidationException::withMessages([
                        "items.{$index}.variant_id" => 'Cette variante n’est plus disponible.',
                    ]);
                }

                if ($source === 'storefront' && (
                    ! $variant->product->published_at ||
                    $variant->product->published_at->isFuture()
                )) {
                    throw ValidationException::withMessages([
                        "items.{$index}.variant_id" => 'Ce produit n’est pas disponible à la commande.',
                    ]);
                }

                $inventory = Inventory::where('variant_id', $variant->id)
                    ->where('warehouse_id', $warehouseId)
                    ->first();
                $available = $inventory?->available() ?? 0;

                if ($available < $line['quantity'] && ! $variant->is_preorderable && $source !== 'storefront') {
                    throw new InsufficientStockException($variant->id, $line['quantity'], $available);
                }

                $lineSubtotal = $variant->price_xof * $line['quantity'];
                $subtotal += $lineSubtotal;
                $lines[] = [
                    'variant' => $variant,
                    'quantity' => $line['quantity'],
                    'unit_price_xof' => $variant->price_xof,
                    'subtotal_xof' => $lineSubtotal,
                ];
            }

            $promoCode = null;
            $discount = 0;
            if (! empty($data['promo_code'])) {
                $quote = $this->promoCodes->quote($data['promo_code'], $subtotal, lock: true);
                $promoCode = $quote['promo'];
                $discount = $quote['discount_xof'];
            }

            $deliveryFee = $data['delivery_fee_xof'] ?? null;
            $order = Order::create([
                'customer_id' => $customer->id,
                'source' => $source,
                'status' => Order::STATUS_NEW,
                'delivery_address' => $data['delivery_address'],
                'delivery_city' => $data['delivery_city'] ?? null,
                'delivery_instructions' => $data['delivery_instructions'] ?? null,
                'subtotal_xof' => $subtotal,
                'delivery_fee_xof' => $deliveryFee,
                'discount_xof' => $discount,
                'promo_code_id' => $promoCode?->id,
                'total_xof' => $subtotal - $discount + ($deliveryFee ?? 0),
                'idempotency_key' => $key,
                'created_by' => $userId,
            ]);
            $order->update(['reference' => sprintf('DZ-%s-%06d', now()->format('ymd'), $order->id)]);

            foreach ($lines as $line) {
                $variant = $line['variant'];
                $order->items()->create([
                    'variant_id' => $variant->id,
                    'product_name' => $variant->product->name,
                    'sku' => $variant->sku,
                    'size' => $variant->size,
                    'color' => $variant->color,
                    'quantity' => $line['quantity'],
                    'unit_price_xof' => $line['unit_price_xof'],
                    'subtotal_xof' => $line['subtotal_xof'],
                ]);
            }

            if ($promoCode) {
                $promoCode->increment('used_count');
            }

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'to_status' => Order::STATUS_NEW,
                'note' => 'Commande créée.',
                'changed_by' => $userId,
            ]);
            AuditLog::record('order.created', $userId, ['source' => $source], $order);

            return [$order->load(['customer', 'items', 'statusHistory.user']), true];
        });
    }

    public function changeStatus(Order $order, string $status, ?string $note, ?int $userId): Order
    {
        return DB::transaction(function () use ($order, $status, $note, $userId) {
            $order = Order::query()->lockForUpdate()->findOrFail($order->id);
            $allowed = self::TRANSITIONS[$order->status] ?? [];

            if (! in_array($status, $allowed, true)) {
                throw ValidationException::withMessages([
                    'status' => "Transition impossible de « {$order->status} » à « {$status} ».",
                ]);
            }

            if ($status === Order::STATUS_CONFIRMED) {
                $this->reserveOrderItems($order);
            }

            if ($status === Order::STATUS_CANCELED) {
                $this->releaseOrderReservations($order);
            }

            if ($status === Order::STATUS_DELIVERED) {
                $this->consumeOrderReservations($order, $userId);
            }

            $previous = $order->status;
            $order->update([
                'status' => $status,
                'delivered_at' => $status === Order::STATUS_DELIVERED ? now() : $order->delivered_at,
                'canceled_at' => $status === Order::STATUS_CANCELED ? now() : $order->canceled_at,
            ]);
            $order->statusHistory()->create([
                'from_status' => $previous,
                'to_status' => $status,
                'note' => $note,
                'changed_by' => $userId,
            ]);
            AuditLog::record('order.status_changed', $userId, [
                'from' => $previous,
                'to' => $status,
            ], $order);

            return $order->load(['customer', 'items', 'statusHistory.user']);
        });
    }

    private function reserveOrderItems(Order $order): void
    {
        $warehouseId = Warehouse::default()->id;

        foreach ($order->items()->with('variant')->get() as $item) {
            if (! $item->variant) {
                throw ValidationException::withMessages([
                    'status' => "La variante {$item->sku} n’existe plus.",
                ]);
            }

            $inventory = Inventory::where('variant_id', $item->variant_id)
                ->where('warehouse_id', $warehouseId)
                ->first();
            $available = $inventory?->available() ?? 0;
            $toReserve = min($item->quantity, max(0, $available));

            if ($toReserve < $item->quantity && ! $item->variant->is_preorderable && $order->source !== 'storefront') {
                throw new InsufficientStockException($item->variant_id, $item->quantity, $available);
            }

            if ($toReserve > 0) {
                $reservation = $this->inventory->reserve(
                    $item->variant_id,
                    $toReserve,
                    $item->id,
                    warehouseId: $warehouseId,
                );
                $reservation->update(['expires_at' => null]);
            }
        }
    }

    private function releaseOrderReservations(Order $order): void
    {
        StockReservation::whereIn('order_item_id', $order->items()->select('id'))
            ->where('status', 'active')
            ->get()
            ->each(fn (StockReservation $reservation) => $this->inventory->release($reservation));
    }

    private function consumeOrderReservations(Order $order, ?int $userId): void
    {
        StockReservation::whereIn('order_item_id', $order->items()->select('id'))
            ->where('status', 'active')
            ->get()
            ->each(fn (StockReservation $reservation) => $this->inventory->consume($reservation, $userId));
    }
}
