<?php

namespace App\Http\Controllers\Api\V1\Control;

use App\Http\Controllers\Controller;
use App\Models\{AuditLog, DeliveryZone, StoreSetting};
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SettingsController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json([
            'store' => StoreSetting::findOrFail(1),
            'delivery_zones' => DeliveryZone::orderBy('name')->get(),
        ]);
    }

    public function updateStore(Request $request): JsonResponse
    {
        $data = $request->validate([
            'store_name' => ['required', 'string', 'max:120'],
            'tagline' => ['required', 'string', 'max:180'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'address' => ['nullable', 'string', 'max:1000'],
        ]);
        $store = StoreSetting::findOrFail(1);
        $store->update($data);
        AuditLog::record('settings.store_updated', $request->user()->id);

        return response()->json(['data' => $store->refresh()]);
    }

    public function storeZone(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120', 'unique:delivery_zones,name'],
            'city' => ['nullable', 'string', 'max:120'],
            'fee_xof' => ['required', 'integer', 'min:0', 'max:10000000'],
            'is_active' => ['sometimes', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);
        $zone = DeliveryZone::create($data);
        AuditLog::record('settings.delivery_zone_created', $request->user()->id, subject: $zone);

        return response()->json(['data' => $zone], 201);
    }

    public function updateZone(Request $request, DeliveryZone $deliveryZone): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120', Rule::unique('delivery_zones', 'name')->ignore($deliveryZone->id)],
            'city' => ['nullable', 'string', 'max:120'],
            'fee_xof' => ['required', 'integer', 'min:0', 'max:10000000'],
            'is_active' => ['required', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);
        $deliveryZone->update($data);
        AuditLog::record('settings.delivery_zone_updated', $request->user()->id, subject: $deliveryZone);

        return response()->json(['data' => $deliveryZone->refresh()]);
    }

    public function destroyZone(Request $request, DeliveryZone $deliveryZone): JsonResponse
    {
        $deliveryZone->delete();
        AuditLog::record('settings.delivery_zone_deleted', $request->user()->id, ['name' => $deliveryZone->name]);

        return response()->json([], 204);
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:12', 'confirmed'],
        ]);
        $user = $request->user();
        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages(['current_password' => 'Le mot de passe actuel est incorrect.']);
        }

        $currentTokenId = $user->currentAccessToken()?->getKey();
        $user->tokens()->when($currentTokenId, fn ($tokens) => $tokens->where('id', '!=', $currentTokenId))->delete();
        $user->update(['password' => $data['password']]);
        AuditLog::record('settings.password_updated', $user->id);

        return response()->json(['message' => 'Mot de passe mis à jour.']);
    }
}
