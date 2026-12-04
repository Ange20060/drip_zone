<?php

namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Http\Requests\Control\OrderRequest;
use App\Http\Resources\Control\OrderResource;
use App\Models\{AuditLog, Order};
use App\Services\OrderService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    private const WITH = ['customer', 'items', 'statusHistory.user'];

    public function index(Request $request)
    {
        $filters = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', Rule::in([
                Order::STATUS_NEW,
                Order::STATUS_CONFIRMED,
                Order::STATUS_PREPARING,
                Order::STATUS_SHIPPED,
                Order::STATUS_DELIVERED,
                Order::STATUS_CANCELED,
            ])],
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
        ]);

        $orders = Order::with(self::WITH)
            ->when($filters['status'] ?? null, fn ($query, $status) => $query->where('status', $status))
            ->when($filters['customer_id'] ?? null, fn ($query, $id) => $query->where('customer_id', $id))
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
            ->paginate(20)
            ->withQueryString();

        return OrderResource::collection($orders);
    }

    public function store(OrderRequest $request, OrderService $orders): \Illuminate\Http\JsonResponse
    {
        [$order] = $orders->create($request->validated(), 'control', $request->user()->id);

        return (new OrderResource($order))->response()->setStatusCode(201);
    }

    public function show(Order $order): OrderResource
    {
        return new OrderResource($order->load(self::WITH));
    }

    public function status(Request $request, Order $order, OrderService $orders): OrderResource
    {
        $data = $request->validate([
            'status' => ['required', Rule::in([
                Order::STATUS_NEW,
                Order::STATUS_CONFIRMED,
                Order::STATUS_PREPARING,
                Order::STATUS_SHIPPED,
                Order::STATUS_DELIVERED,
                Order::STATUS_CANCELED,
            ])],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        return new OrderResource($orders->changeStatus(
            $order,
            $data['status'],
            $data['note'] ?? null,
            $request->user()->id,
        ));
    }

    public function deliveryFee(Request $request, Order $order): OrderResource
    {
        $data = $request->validate([
            'delivery_fee_xof' => ['required', 'integer', 'min:0', 'max:10000000'],
        ]);

        return DB::transaction(function () use ($request, $order, $data) {
            $lockedOrder = Order::query()->lockForUpdate()->findOrFail($order->id);
            if ($lockedOrder->status !== Order::STATUS_NEW || $lockedOrder->payments()->exists()) {
                throw ValidationException::withMessages([
                    'delivery_fee_xof' => 'Les frais de livraison ne peuvent être modifiés qu’avant confirmation et encaissement.',
                ]);
            }

            $lockedOrder->update([
                'delivery_fee_xof' => $data['delivery_fee_xof'],
                'total_xof' => $lockedOrder->subtotal_xof - $lockedOrder->discount_xof + $data['delivery_fee_xof'],
            ]);
            AuditLog::record('order.delivery_fee_confirmed', $request->user()->id, [
                'delivery_fee_xof' => $data['delivery_fee_xof'],
            ], $lockedOrder);

            return new OrderResource($lockedOrder->load(self::WITH));
        });
    }
}
