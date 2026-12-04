<?php

namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Models\{AuditLog, Order, OrderPayment};
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PaymentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:100']]);
        $payments = OrderPayment::query()
            ->with(['order.customer', 'verifier:id,name'])
            ->when($filters['q'] ?? null, function ($query, $term) {
                $like = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $term) . '%';
                $query->whereHas('order', fn ($order) => $order
                    ->whereRaw("LOWER(reference) LIKE LOWER(?) ESCAPE '!'", [$like])
                    ->orWhereHas('customer', fn ($customer) => $customer
                        ->whereRaw("LOWER(name) LIKE LOWER(?) ESCAPE '!'", [$like])));
            })
            ->latest('paid_at')
            ->latest('id')
            ->paginate(30)
            ->withQueryString();

        return response()->json([
            'data' => $payments->getCollection()->map(fn (OrderPayment $payment) => $this->serialize($payment))->values(),
            'meta' => [
                'total' => $payments->total(),
                'current_page' => $payments->currentPage(),
                'last_page' => $payments->lastPage(),
                'per_page' => $payments->perPage(),
            ],
        ]);
    }

    public function outstanding(Request $request): JsonResponse
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:100']]);
        $orders = Order::query()
            ->with('customer')
            ->withSum('payments', 'amount_xof')
            ->whereNotIn('status', [Order::STATUS_CANCELED])
            ->whereNotNull('delivery_fee_xof')
            ->whereRaw('COALESCE((SELECT SUM(amount_xof) FROM order_payments WHERE order_payments.order_id = orders.id), 0) < orders.total_xof')
            ->when($filters['q'] ?? null, function ($query, $term) {
                $like = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $term) . '%';
                $query->where(function ($search) use ($like) {
                    $search->whereRaw("LOWER(reference) LIKE LOWER(?) ESCAPE '!'", [$like])
                        ->orWhereHas('customer', fn ($customer) => $customer
                            ->whereRaw("LOWER(name) LIKE LOWER(?) ESCAPE '!'", [$like])
                            ->orWhereRaw("LOWER(phone) LIKE LOWER(?) ESCAPE '!'", [$like]));
                });
            })
            ->latest('id')
            ->paginate(30)
            ->withQueryString();

        return response()->json([
            'data' => $orders->getCollection()->map(fn (Order $order) => [
            'id' => $order->id,
            'reference' => $order->reference,
            'status' => $order->status,
            'customer' => ['name' => $order->customer->name, 'phone' => $order->customer->phone],
            'subtotal_xof' => $order->subtotal_xof,
            'delivery_fee_xof' => $order->delivery_fee_xof,
            'total_xof' => $order->total_xof,
            'paid_xof' => (int) ($order->payments_sum_amount_xof ?? 0),
            'balance_xof' => $order->total_xof - (int) ($order->payments_sum_amount_xof ?? 0),
            'created_at' => $order->created_at,
            ])->values(),
            'meta' => [
                'total' => $orders->total(),
                'current_page' => $orders->currentPage(),
                'last_page' => $orders->lastPage(),
                'per_page' => $orders->perPage(),
            ],
        ]);
    }

    public function bankTransfer(Request $request, Order $order): JsonResponse
    {
        $data = $request->validate([
            'amount_xof' => ['required', 'integer', 'min:1', 'max:100000000'],
            'paid_at' => ['required', 'date'],
            'reference' => ['required', 'string', 'min:3', 'max:120'],
            'idempotency_key' => ['required', 'string', 'min:8', 'max:100'],
            'statement_verified' => ['accepted'],
        ]);
        $data['reference'] = trim($data['reference']);
        if (mb_strlen($data['reference']) < 3) {
            throw ValidationException::withMessages(['reference' => 'La référence doit contenir au moins trois caractères.']);
        }

        [$payment, $replayed] = DB::transaction(function () use ($data, $order, $request) {
            $existing = OrderPayment::where('idempotency_key', $data['idempotency_key'])->first();
            if ($existing) {
                if (
                    $existing->order_id !== $order->id ||
                    $existing->amount_xof !== (int) $data['amount_xof'] ||
                    $existing->reference !== $data['reference']
                ) {
                    throw ValidationException::withMessages([
                        'idempotency_key' => 'Cette clé a déjà été utilisée pour un autre paiement.',
                    ]);
                }

                return [$existing->load(['order.customer', 'verifier:id,name']), true];
            }

            $lockedOrder = Order::query()->lockForUpdate()->findOrFail($order->id);
            if ($lockedOrder->status === Order::STATUS_CANCELED) {
                throw ValidationException::withMessages(['order' => 'Une commande annulée ne peut pas être encaissée.']);
            }
            if ($lockedOrder->delivery_fee_xof === null) {
                throw ValidationException::withMessages(['order' => 'Confirme les frais de livraison avant d’enregistrer un paiement.']);
            }

            if (OrderPayment::where('reference', $data['reference'])->exists()) {
                throw ValidationException::withMessages(['reference' => 'Cette référence bancaire a déjà été enregistrée.']);
            }

            $paid = (int) $lockedOrder->payments()->sum('amount_xof');
            $balance = $lockedOrder->total_xof - $paid;
            if ((int) $data['amount_xof'] > $balance) {
                throw ValidationException::withMessages(['amount_xof' => "Le montant dépasse le solde restant de {$balance} XOF."]);
            }

            $payment = $lockedOrder->payments()->create([
                'method' => 'bank_transfer',
                'amount_xof' => $data['amount_xof'],
                'paid_at' => $data['paid_at'],
                'reference' => trim($data['reference']),
                'idempotency_key' => $data['idempotency_key'],
                'statement_verified_at' => now(),
                'verified_by' => $request->user()->id,
            ]);
            AuditLog::record('order.payment_verified', $request->user()->id, [
                'amount_xof' => (int) $data['amount_xof'],
                'method' => 'bank_transfer',
                'reference' => $data['reference'],
            ], $lockedOrder);

            return [$payment->load(['order.customer', 'verifier:id,name']), false];
        });

        return response()->json([
            'data' => $this->serialize($payment),
            'replayed' => $replayed,
        ], $replayed ? 200 : 201);
    }

    private function serialize(OrderPayment $payment): array
    {
        return [
            'id' => $payment->id,
            'method' => $payment->method,
            'amount_xof' => $payment->amount_xof,
            'paid_at' => $payment->paid_at?->toDateString(),
            'reference' => $payment->reference,
            'status' => 'verified',
            'verified_at' => $payment->statement_verified_at,
            'verified_by' => $payment->verifier?->name,
            'order' => [
                'id' => $payment->order->id,
                'reference' => $payment->order->reference,
                'customer' => $payment->order->customer->name,
            ],
        ];
    }
}
