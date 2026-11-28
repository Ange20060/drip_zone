<?php
namespace App\Services;

use App\Models\{GoodsReceipt, GoodsReceiptItem, PurchaseOrder, PurchaseOrderPayment, SupplierProduct};
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ProcurementService
{
    public function __construct(private InventoryService $inventory) {}

    public function createDraft(array $data, int $userId): PurchaseOrder
    {
        return DB::transaction(function () use ($data, $userId) {
            $po = PurchaseOrder::create([
                'supplier_id' => $data['supplier_id'],
                'status' => 'draft',
                'expected_at' => $data['expected_at'] ?? null,
                'note' => $data['note'] ?? null,
                'created_by' => $userId,
            ]);
            $po->update(['reference' => sprintf('PO-%s-%04d', now()->format('Ym'), $po->id)]);
            $this->syncItems($po, $data['items']);

            return $po;
        });
    }

    public function updateDraft(PurchaseOrder $po, array $data): PurchaseOrder
    {
        return DB::transaction(function () use ($po, $data) {
            $po = PurchaseOrder::lockForUpdate()->findOrFail($po->id);
            abort_unless($po->status === 'draft', 409, 'Seul un bon en brouillon peut être modifié.');

            $po->update(array_intersect_key($data, array_flip(['expected_at', 'note'])));
            if (isset($data['items'])) {
                $this->syncItems($po, $data['items']);
            }

            return $po;
        });
    }

    public function place(PurchaseOrder $po): PurchaseOrder
    {
        return DB::transaction(function () use ($po) {
            $po = PurchaseOrder::lockForUpdate()->findOrFail($po->id);
            abort_unless($po->status === 'draft', 409, 'Ce bon a déjà été passé.');
            abort_unless($po->items()->exists(), 422, 'Un bon sans article ne peut pas être passé.');

            $po->update(['status' => 'ordered', 'ordered_at' => now()]);

            return $po;
        });
    }

    public function cancel(PurchaseOrder $po): PurchaseOrder
    {
        return DB::transaction(function () use ($po) {
            $po = PurchaseOrder::lockForUpdate()->findOrFail($po->id);
            abort_unless(in_array($po->status, ['draft', 'ordered'], true), 409, 'Annulation impossible dans cet état.');
            abort_if($po->receipts()->exists(), 409, 'Des marchandises ont déjà été reçues.');

            $po->update(['status' => 'canceled', 'canceled_at' => now()]);

            return $po;
        });
    }

    /** Clôture : accepte le reliquat éventuel (les quantités non reçues ne seront plus attendues). */
    public function close(PurchaseOrder $po): PurchaseOrder
    {
        return DB::transaction(function () use ($po) {
            $po = PurchaseOrder::lockForUpdate()->findOrFail($po->id);
            abort_unless(in_array($po->status, ['partially_received', 'received'], true), 409,
                'Seul un bon (partiellement) reçu peut être clôturé.');

            $po->update(['status' => 'closed', 'closed_at' => now()]);

            return $po;
        });
    }

    public function addPayment(PurchaseOrder $po, array $data, int $userId): PurchaseOrderPayment
    {
        return DB::transaction(function () use ($po, $data, $userId) {
            $po = PurchaseOrder::lockForUpdate()->findOrFail($po->id);
            abort_if($po->status === 'canceled', 409, 'Bon annulé.');
            $po->load('items', 'payments');

            $remaining = $po->totalXof() - $po->paidXof();
            if ($data['amount_xof'] > $remaining) {
                throw ValidationException::withMessages([
                    'amount_xof' => "Le montant dépasse le solde du bon ({$remaining} XOF).",
                ]);
            }

            return $po->payments()->create($data + ['created_by' => $userId]);
        });
    }

    /**
     * Réception transactionnelle et idempotente.
     * @return array{0: GoodsReceipt, 1: bool} [réception, créée ?]
     */
    public function receive(PurchaseOrder $po, string $key, array $lines, int $userId, ?string $note = null): array
    {
        return DB::transaction(function () use ($po, $key, $lines, $userId, $note) {
            // Verrou : deux requêtes simultanées sur ce bon passent l'une après l'autre
            $po = PurchaseOrder::lockForUpdate()->findOrFail($po->id);

            if ($existing = GoodsReceipt::where('idempotency_key', $key)->first()) {
                abort_if($existing->purchase_order_id !== $po->id, 409, 'Clé d\'idempotence déjà utilisée.');

                return [$existing, false]; // rejeu : aucune nouvelle entrée de stock
            }

            abort_unless(in_array($po->status, ['ordered', 'partially_received'], true), 409,
                'Ce bon n\'accepte pas de réception dans son état actuel.');

            $items = $po->items()->lockForUpdate()->get()->keyBy('id');

            $receipt = GoodsReceipt::create([
                'purchase_order_id' => $po->id,
                'idempotency_key' => $key,
                'received_at' => now(),
                'note' => $note,
                'created_by' => $userId,
            ]);

            foreach ($lines as $i => $line) {
                $item = $items[$line['purchase_order_item_id']]
                    ?? throw ValidationException::withMessages(["lines.{$i}.purchase_order_item_id" => 'Article absent de ce bon.']);

                $qty = (int) $line['quantity'];
                $remaining = $item->quantity - $item->received_quantity;
                if ($qty > $remaining) {
                    throw ValidationException::withMessages(["lines.{$i}.quantity" => "Quantité restante à recevoir : {$remaining}."]);
                }

                GoodsReceiptItem::create([
                    'goods_receipt_id' => $receipt->id,
                    'purchase_order_item_id' => $item->id,
                    'quantity' => $qty,
                ]);

                $this->inventory->receive(
                    $item->variant_id, $qty,
                    "goods_receipt:{$receipt->id}:item:{$item->id}",
                    null, GoodsReceipt::class, $receipt->id, $userId,
                );

                $item->increment('received_quantity', $qty);
            }

            $complete = $items->every(fn ($i) => $i->received_quantity >= $i->quantity);
            $po->update(['status' => $complete ? 'received' : 'partially_received']);

            return [$receipt, true];
        });
    }

    private function syncItems(PurchaseOrder $po, array $items): void
    {
        $tariffs = SupplierProduct::where('supplier_id', $po->supplier_id)->pluck('unit_cost_xof', 'variant_id');
        $po->items()->delete();

        foreach ($items as $i => $line) {
            $cost = $line['unit_cost_xof'] ?? $tariffs[$line['variant_id']] ?? null;
            if ($cost === null) {
                throw ValidationException::withMessages([
                    "items.{$i}.unit_cost_xof" => 'Prix d\'achat requis : aucun tarif fournisseur pour cette variante.',
                ]);
            }
            $po->items()->create([
                'variant_id' => $line['variant_id'],
                'quantity' => $line['quantity'],
                'unit_cost_xof' => $cost,
            ]);
        }
    }
}
