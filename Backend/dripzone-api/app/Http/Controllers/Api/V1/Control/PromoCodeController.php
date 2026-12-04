<?php

namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Models\{AuditLog, PromoCode};
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class PromoCodeController extends Controller
{
    public function index(Request $request)
    {
        $filters = $request->validate(['q' => ['nullable', 'string', 'max:32']]);
        $codes = PromoCode::query()
            ->when($filters['q'] ?? null, fn ($query, $term) => $query->where('code', 'like', '%' . mb_strtoupper($term) . '%'))
            ->orderByDesc('id')
            ->paginate(30)
            ->withQueryString();

        return response()->json([
            'data' => $codes->items(),
            'meta' => [
                'total' => $codes->total(),
                'current_page' => $codes->currentPage(),
                'last_page' => $codes->lastPage(),
                'per_page' => $codes->perPage(),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $code = PromoCode::create($this->validated($request));
        AuditLog::record('promo_code.created', $request->user()->id, subject: $code);

        return response()->json(['data' => $code], 201);
    }

    public function update(Request $request, PromoCode $promoCode)
    {
        $promoCode->update($this->validated($request, $promoCode));
        AuditLog::record('promo_code.updated', $request->user()->id, subject: $promoCode);

        return response()->json(['data' => $promoCode->refresh()]);
    }

    public function destroy(Request $request, PromoCode $promoCode)
    {
        if ($promoCode->orders()->exists()) {
            $promoCode->update(['is_active' => false]);
            AuditLog::record('promo_code.deactivated', $request->user()->id, subject: $promoCode);

            return response()->noContent();
        }

        $promoCode->delete();
        AuditLog::record('promo_code.deleted', $request->user()->id, ['code' => $promoCode->code]);

        return response()->noContent();
    }

    private function validated(Request $request, ?PromoCode $promoCode = null): array
    {
        if ($request->has('code')) {
            $request->merge(['code' => mb_strtoupper(trim((string) $request->input('code')))]);
        }
        $data = $request->validate([
            'code' => ['required', 'string', 'min:3', 'max:32', 'regex:/^[A-Za-z0-9-]+$/', Rule::unique('promo_codes', 'code')->ignore($promoCode?->id)],
            'type' => ['required', Rule::in(['fixed', 'percentage'])],
            'value' => ['required', 'integer', 'min:1', 'max:100000000'],
            'minimum_subtotal_xof' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'usage_limit' => ['nullable', 'integer', 'min:1', 'max:1000000'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
        if ($data['type'] === 'percentage' && $data['value'] > 100) {
            throw ValidationException::withMessages(['value' => 'Un pourcentage de remise ne peut pas dépasser 100.']);
        }
        return $data;
    }
}
