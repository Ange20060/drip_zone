<?php
namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Http\Requests\Control\PurchaseOrderRequest;
use App\Http\Resources\Control\PurchaseOrderResource;
use App\Models\{AuditLog, PurchaseOrder};
use App\Services\ProcurementService;
use Illuminate\Http\{JsonResponse, Request};

class PurchaseOrderController extends Controller
{
    private const WITH = ['supplier', 'items.variant.product', 'payments', 'receipts.items'];

    public function __construct(private ProcurementService $service) {}

    public function index(Request $request)
    {
        $orders = PurchaseOrder::with(self::WITH)
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->filled('supplier_id'), fn ($q) => $q->where('supplier_id', $request->integer('supplier_id')))
            ->latest('id')->paginate(20);

        return PurchaseOrderResource::collection($orders);
    }

    public function store(PurchaseOrderRequest $request): JsonResponse
    {
        $po = $this->service->createDraft($request->validated(), $request->user()->id);
        AuditLog::record('purchase_order.created', $request->user()->id, subject: $po);

        return (new PurchaseOrderResource($po->load(self::WITH)))->response()->setStatusCode(201);
    }

    public function show(PurchaseOrder $purchaseOrder): PurchaseOrderResource
    {
        return new PurchaseOrderResource($purchaseOrder->load(self::WITH));
    }

    public function update(PurchaseOrderRequest $request, PurchaseOrder $purchaseOrder): PurchaseOrderResource
    {
        $po = $this->service->updateDraft($purchaseOrder, $request->validated());
        AuditLog::record('purchase_order.updated', $request->user()->id, subject: $po);

        return new PurchaseOrderResource($po->load(self::WITH));
    }

    public function place(Request $request, PurchaseOrder $purchaseOrder): PurchaseOrderResource
    {
        $po = $this->service->place($purchaseOrder);
        AuditLog::record('purchase_order.placed', $request->user()->id, subject: $po);

        return new PurchaseOrderResource($po->load(self::WITH));
    }

    public function cancel(Request $request, PurchaseOrder $purchaseOrder): PurchaseOrderResource
    {
        $po = $this->service->cancel($purchaseOrder);
        AuditLog::record('purchase_order.canceled', $request->user()->id, subject: $po);

        return new PurchaseOrderResource($po->load(self::WITH));
    }

    public function close(Request $request, PurchaseOrder $purchaseOrder): PurchaseOrderResource
    {
        $po = $this->service->close($purchaseOrder);
        AuditLog::record('purchase_order.closed', $request->user()->id, subject: $po);

        return new PurchaseOrderResource($po->load(self::WITH));
    }

    public function addPayment(Request $request, PurchaseOrder $purchaseOrder): PurchaseOrderResource
    {
        $data = $request->validate([
            'amount_xof' => ['required', 'integer', 'min:1', 'max:1000000000'],
            'paid_at' => ['required', 'date', 'before_or_equal:today'],
            'method' => ['nullable', 'string', 'max:40'],
            'reference' => ['nullable', 'string', 'max:120'],
        ]);

        $this->service->addPayment($purchaseOrder, $data, $request->user()->id);
        AuditLog::record('purchase_order.payment_added', $request->user()->id, ['amount_xof' => $data['amount_xof']], $purchaseOrder);

        return new PurchaseOrderResource($purchaseOrder->fresh(self::WITH));
    }

    public function receive(Request $request, PurchaseOrder $purchaseOrder): JsonResponse
    {
        $data = $request->validate([
            'idempotency_key' => ['required', 'string', 'min:8', 'max:100'],
            'note' => ['nullable', 'string', 'max:1000'],
            'lines' => ['required', 'array', 'min:1', 'max:100'],
            'lines.*.purchase_order_item_id' => ['required', 'integer', 'distinct'],
            'lines.*.quantity' => ['required', 'integer', 'min:1', 'max:10000'],
        ]);

        [$receipt, $created] = $this->service->receive(
            $purchaseOrder, $data['idempotency_key'], $data['lines'], $request->user()->id, $data['note'] ?? null,
        );

        if ($created) {
            AuditLog::record('purchase_order.received', $request->user()->id, ['receipt_id' => $receipt->id], $purchaseOrder);
        }

        return response()->json([
            'replayed' => ! $created,
            'receipt_id' => $receipt->id,
            'purchase_order' => new PurchaseOrderResource($purchaseOrder->fresh(self::WITH)),
        ], $created ? 201 : 200);
    }
}
