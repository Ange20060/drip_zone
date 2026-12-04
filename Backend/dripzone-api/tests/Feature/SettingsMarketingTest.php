<?php

use App\Models\PromoCode;
use App\Models\User;
use Illuminate\Support\Facades\Hash;

it('allows owners to configure store details, zones, promo codes and account security', function () {
    $user = User::factory()->create([
        'role' => 'owner',
        'password' => 'Old-password-123!',
    ]);
    $token = $user->createToken('settings-test')->plainTextToken;
    $this->getJson('/api/v1/control/settings')->assertUnauthorized();

    $this->withToken($token)->patchJson('/api/v1/control/settings/store', [
        'store_name' => 'DRIP ZONE COTONOU',
        'tagline' => 'Fais parler ton drip',
        'phone' => '+22997000000',
        'email' => 'hello@dripzone.test',
        'address' => 'Cotonou',
    ])->assertOk()->assertJsonPath('data.store_name', 'DRIP ZONE COTONOU');

    $zone = $this->withToken($token)->postJson('/api/v1/control/delivery-zones', [
        'name' => 'Cotonou centre',
        'city' => 'Cotonou',
        'fee_xof' => 1500,
        'is_active' => true,
    ])->assertCreated()->assertJsonPath('data.fee_xof', 1500);
    $zoneId = $zone->json('data.id');

    $this->withToken($token)->postJson('/api/v1/control/promo-codes', [
        'code' => 'drip10',
        'type' => 'percentage',
        'value' => 10,
        'is_active' => true,
    ])->assertCreated()->assertJsonPath('data.code', 'DRIP10');
    expect(PromoCode::where('code', 'DRIP10')->exists())->toBeTrue();
    $this->withToken($token)->getJson('/api/v1/control/promo-codes')
        ->assertOk()->assertJsonPath('meta.current_page', 1)->assertJsonPath('data.0.code', 'DRIP10');

    $this->withToken($token)->patchJson("/api/v1/control/delivery-zones/{$zoneId}", [
        'name' => 'Cotonou centre',
        'city' => 'Cotonou',
        'fee_xof' => 2000,
        'is_active' => true,
        'notes' => 'Zone urbaine',
    ])->assertOk()->assertJsonPath('data.fee_xof', 2000);

    $otherToken = $user->createToken('other-session');
    $this->withToken($token)->patchJson('/api/v1/control/settings/password', [
        'current_password' => 'Old-password-123!',
        'password' => 'New-password-456!',
        'password_confirmation' => 'New-password-456!',
    ])->assertOk();

    expect(Hash::check('New-password-456!', $user->fresh()->password))->toBeTrue()
        ->and($user->tokens()->whereKey($otherToken->accessToken->id)->exists())->toBeFalse();
});
