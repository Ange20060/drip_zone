<?php

namespace App\Services;

use App\Models\PromoCode;
use Illuminate\Validation\ValidationException;

class PromoCodeService
{
    public function quote(string $code, int $subtotal, bool $lock = false): array
    {
        $query = PromoCode::where('code', mb_strtoupper(trim($code)));
        if ($lock) {
            $query->lockForUpdate();
        }
        $promo = $query->first();

        if (! $promo || ! $promo->is_active) {
            throw ValidationException::withMessages(['promo_code' => 'Ce code promo est invalide ou inactif.']);
        }
        if ($promo->starts_at && $promo->starts_at->isFuture()) {
            throw ValidationException::withMessages(['promo_code' => 'Ce code promo n’est pas encore valable.']);
        }
        if ($promo->ends_at && $promo->ends_at->isPast()) {
            throw ValidationException::withMessages(['promo_code' => 'Ce code promo a expiré.']);
        }
        if ($promo->usage_limit !== null && $promo->used_count >= $promo->usage_limit) {
            throw ValidationException::withMessages(['promo_code' => 'Ce code promo a atteint sa limite d’utilisation.']);
        }
        if ($promo->minimum_subtotal_xof !== null && $subtotal < $promo->minimum_subtotal_xof) {
            throw ValidationException::withMessages(['promo_code' => 'Le montant minimum pour ce code promo n’est pas atteint.']);
        }

        $discount = $promo->type === 'percentage'
            ? (int) floor($subtotal * $promo->value / 100)
            : min($subtotal, $promo->value);

        return ['promo' => $promo, 'discount_xof' => $discount];
    }
}
