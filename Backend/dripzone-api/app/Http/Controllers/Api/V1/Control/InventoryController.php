<?php

namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Inventory;
use App\Models\InventoryMovement;
use App\Models\PurchaseOrder;
use App\Services\InventoryService;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\Rule;

class InventoryController extends Controller
{
    private function paginated(LengthAwarePaginator $items): JsonResponse
    {
        return response()->json([
            'data' => $items->items(),
            'meta' => [
                'total' => $items->total(),
                'current_page' => $items->currentPage(),
                'last_page' => $items->lastPage(),
                'per_page' => $items->perPage(),
            ],
        ]);
    }

    private function base(): Builder
    {
        return Inventory::query()
            ->join('product_variants as v', 'v.id', '=', 'inventory.variant_id')
            ->join('products as p', 'p.id', '=', 'v.product_id')
            ->whereNull('p.deleted_at')
            ->select('inventory.*', 'v.sku', 'v.size', 'v.color', 'v.is_preorderable', 'p.name as product_name');
    }

    private function row($i): array
    {
        $onHand = (int) $i->quantity_on_hand;
        $reserved = (int) $i->quantity_reserved;
        $available = $onHand - $reserved;
        $threshold = (int) $i->low_stock_threshold;

        return [
            'id' => $i->id,
            'variant_id' => $i->variant_id,
            'warehouse_id' => $i->warehouse_id,
            'sku' => $i->sku,
            'product' => $i->product_name,
            'size' => $i->size,
            'color' => $i->color,
            'is_preorderable' => (bool) $i->is_preorderable,
            'on_hand' => $onHand,
            'reserved' => $reserved,
            'available' => $available,
            'low_stock_threshold' => $threshold,
            'status' => $available <= 0 ? 'out' : ($available <= $threshold ? 'low' : 'ok'),
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $f = $request->validate([
            'q' => ['nullable', 'string', 'max:80'],
            'status' => ['nullable', Rule::in(['ok', 'low', 'out'])],
        ]);

        $items = $this->base()
            ->when($f['q'] ?? null, function ($q, $t) {
                $like = '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $t).'%';
                $q->where(fn ($w) => $w
                    ->whereRaw("LOWER(v.sku) LIKE LOWER(?) ESCAPE '!'", [$like])
                    ->orWhereRaw("LOWER(p.name) LIKE LOWER(?) ESCAPE '!'", [$like]));
            })
            ->when(($f['status'] ?? null) === 'out', fn ($q) => $q->out())
            ->when(($f['status'] ?? null) === 'low', fn ($q) => $q->low())
            ->when(($f['status'] ?? null) === 'ok', fn ($q) => $q->ok())
            ->orderBy('p.name')->orderBy('v.size')
            ->paginate(30)
            ->withQueryString();

        return $this->paginated($items->through(fn ($i) => $this->row($i)));
    }

    public function movements(Request $request): JsonResponse
    {
        $f = $request->validate([
            'variant_id' => ['nullable', 'integer'],
            'type' => ['nullable', Rule::in(['receipt', 'sale', 'adjustment', 'reversal', 'return'])],
            'from' => ['nullable', 'date'],
            'to' => ['nullable', 'date', 'after_or_equal:from'],
        ]);

        $movements = InventoryMovement::query()
            ->with('variant.product:id,name')
            ->when($f['variant_id'] ?? null, fn ($q, $v) => $q->where('variant_id', $v))
            ->when($f['type'] ?? null, fn ($q, $t) => $q->where('type', $t))
            ->when($f['from'] ?? null, fn ($q, $d) => $q->where('created_at', '>=', $d))
            ->when($f['to'] ?? null, fn ($q, $d) => $q->where('created_at', '<=', Carbon::parse($d)->endOfDay()))
            ->orderByDesc('id')
            ->paginate(30)
            ->withQueryString();

        return $this->paginated($movements->through(fn ($m) => [
            'id' => $m->id,
            'type' => $m->type,
            'reason' => $m->reason,
            'quantity' => $m->quantity,
            'note' => $m->note,
            'sku' => $m->variant?->sku,
            'product' => $m->variant?->product?->name,
            'reference_type' => $m->reference_type ? class_basename($m->reference_type) : null,
            'reference_id' => $m->reference_id,
            'reverses_movement_id' => $m->reverses_movement_id,
            'created_by' => $m->created_by,
            'created_at' => $m->created_at,
        ]));
    }

    public function adjust(Request $request, InventoryService $inventory): JsonResponse
    {
        $data = $request->validate([
            'variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'quantity' => ['required', 'integer', 'not_in:0', 'between:-10000,10000'],
            'reason' => ['required', Rule::in(['count_correction', 'damage', 'loss', 'found', 'other'])],
            'note' => ['nullable', 'string', 'max:500', 'required_if:reason,other'],
            'idempotency_key' => ['required', 'string', 'min:8', 'max:100'],
        ]);

        $movement = $inventory->adjust(
            $data['variant_id'], $data['quantity'], $data['reason'],
            $data['note'] ?? null, $data['idempotency_key'], userId: $request->user()->id,
        );
        $created = $movement->wasRecentlyCreated;

        if ($created) {
            AuditLog::record('inventory.adjusted', $request->user()->id,
                ['quantity' => $data['quantity'], 'reason' => $data['reason']], $movement);
        }

        $inv = Inventory::where('variant_id', $movement->variant_id)
            ->where('warehouse_id', $movement->warehouse_id)->first();

        return response()->json([
            'replayed' => ! $created,
            'movement_id' => $movement->id,
            'on_hand' => $inv->quantity_on_hand,
            'reserved' => $inv->quantity_reserved,
            'available' => $inv->available(),
        ], $created ? 201 : 200);
    }

    public function threshold(Request $request, Inventory $inventory): JsonResponse
    {
        $data = $request->validate(['low_stock_threshold' => ['required', 'integer', 'min:0', 'max:1000']]);
        $inventory->update($data);
        AuditLog::record('inventory.threshold_updated', $request->user()->id, $data, $inventory);

        return response()->json(['id' => $inventory->id, 'low_stock_threshold' => $inventory->low_stock_threshold]);
    }

    public function alerts(): JsonResponse
    {
        $active = fn () => $this->base()->where('v.is_active', true)->orderBy('p.name')->orderBy('v.size');

        $low = $active()->low()->get()->map(fn ($i) => $this->row($i))->values();
        $out = $active()->where('v.is_preorderable', false)->out()->get()->map(fn ($i) => $this->row($i))->values();

        $overdue = PurchaseOrder::with(['supplier', 'items'])
            ->whereIn('status', ['ordered', 'partially_received'])
            ->whereDate('expected_at', '<', now()->toDateString())
            ->orderBy('expected_at')->get()
            ->map(fn ($po) => [
                'id' => $po->id,
                'reference' => $po->reference,
                'supplier' => $po->supplier->name,
                'status' => $po->status,
                'expected_at' => $po->expected_at->toDateString(),
                'days_late' => (int) abs($po->expected_at->diffInDays(today())),
                'remaining_units' => (int) $po->items->sum(fn ($i) => $i->quantity - $i->received_quantity),
            ])->values();

        return response()->json([
            'counts' => ['low_stock' => $low->count(), 'out_of_stock' => $out->count(), 'overdue_purchase_orders' => $overdue->count()],
            'low_stock' => $low,
            'out_of_stock' => $out,
            'overdue_purchase_orders' => $overdue,
        ]);
    }
}
