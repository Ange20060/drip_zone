<?php

namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Supplier;
use App\Models\SupplierProduct;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class SupplierController extends Controller
{
    private function rules(bool $partial = false): array
    {
        $req = $partial ? 'sometimes' : 'required';

        return [
            'name' => [$req, 'string', 'max:150'],
            'contact_name' => ['nullable', 'string', 'max:120'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:255'],
            'country' => ['nullable', 'string', 'max:60'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }

    public function index(Request $request): JsonResponse
    {
        $suppliers = Supplier::withCount('purchaseOrders')
            ->when($request->query('q'), fn ($q, $t) => $q->where('name', 'ilike', '%'.addcslashes($t, '%_\\').'%'))
            ->orderBy('name')->paginate(30);

        return response()->json([
            'data' => $suppliers->items(),
            'meta' => [
                'total' => $suppliers->total(),
                'current_page' => $suppliers->currentPage(),
                'last_page' => $suppliers->lastPage(),
                'per_page' => $suppliers->perPage(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $supplier = Supplier::create($request->validate($this->rules()));
        AuditLog::record('supplier.created', $request->user()->id, subject: $supplier);

        return response()->json($supplier, 201);
    }

    public function show(Supplier $supplier): JsonResponse
    {
        return response()->json($supplier->load('products.variant.product:id,name'));
    }

    public function update(Request $request, Supplier $supplier): JsonResponse
    {
        $supplier->update($request->validate($this->rules(true)));
        AuditLog::record('supplier.updated', $request->user()->id, subject: $supplier);

        return response()->json($supplier);
    }

    public function destroy(Request $request, Supplier $supplier): Response
    {
        abort_if($supplier->purchaseOrders()->exists(), 409, 'Ce fournisseur a un historique de bons : désactive-le (is_active=false).');
        $supplier->delete();
        AuditLog::record('supplier.deleted', $request->user()->id, ['name' => $supplier->name]);

        return response()->noContent();
    }

    /** Crée ou met à jour le tarif d'une variante chez ce fournisseur. */
    public function upsertProduct(Request $request, Supplier $supplier): JsonResponse
    {
        $data = $request->validate([
            'variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'supplier_sku' => ['nullable', 'string', 'max:64'],
            'unit_cost_xof' => ['required', 'integer', 'min:0', 'max:100000000'],
            'lead_days' => ['nullable', 'integer', 'min:1', 'max:365'],
        ]);

        $sp = SupplierProduct::updateOrCreate(
            ['supplier_id' => $supplier->id, 'variant_id' => $data['variant_id']],
            $data,
        );
        AuditLog::record('supplier.product_upserted', $request->user()->id, subject: $supplier);

        return response()->json($sp, $sp->wasRecentlyCreated ? 201 : 200);
    }

    public function destroyProduct(Request $request, Supplier $supplier, SupplierProduct $supplierProduct): Response
    {
        abort_unless($supplierProduct->supplier_id === $supplier->id, 404);
        $supplierProduct->delete();

        return response()->noContent();
    }
}
