<?php

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\PersonalAccessToken;

uses(RefreshDatabase::class);

test('example', function () {
    $response = $this->get('/');

    $response->assertStatus(200);
});




beforeEach(function () {
    /** @var User $this->owner */
    $this->owner = User::factory()->create([
        'email' => 'owner@dripzone.test',
        'password' => 'mot-de-passe-solide-123',
        'role' => 'owner',
    ]);
});

it('connecte le propriétaire et renvoie un token', function () {
    $this->postJson('/api/v1/auth/login', [
        'email' => 'owner@dripzone.test',
        'password' => 'mot-de-passe-solide-123',
    ])->assertOk()->assertJsonStructure(['token', 'user' => ['id', 'email', 'role']]);

    expect(AuditLog::where('action', 'auth.login')->count())->toBe(1);
});

it('refuse un mauvais mot de passe sans révéler si l\'email existe', function () {
    $wrong = $this->postJson('/api/v1/auth/login', ['email' => 'owner@dripzone.test', 'password' => 'faux']);
    $unknown = $this->postJson('/api/v1/auth/login', ['email' => 'inconnu@dripzone.test', 'password' => 'faux']);

    $wrong->assertStatus(422);
    expect($wrong->json('errors.email'))->toBe($unknown->json('errors.email'));
    expect(AuditLog::where('action', 'auth.login_failed')->count())->toBe(2);
});

it('bloque après 5 tentatives échouées', function () {
    foreach (range(1, 5) as $i) {
        $this->postJson('/api/v1/auth/login', ['email' => 'owner@dripzone.test', 'password' => 'faux']);
    }

    $this->postJson('/api/v1/auth/login', [
        'email' => 'owner@dripzone.test',
        'password' => 'mot-de-passe-solide-123',
    ])->assertStatus(429);
});

it('exige un token pour /me', function () {
    $this->getJson('/api/v1/auth/me')->assertUnauthorized();
});

it('renvoie le profil avec un token valide', function () {
    /** @var User $this->owner */
    $token = $this->owner->createToken('t')->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/auth/me')
        ->assertOk()->assertJsonPath('email', 'owner@dripzone.test');
});

it('autorise le propriétaire sur la zone control', function () {
    /** @var User $this->owner */
    $token = $this->owner->createToken('t')->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/control/ping')->assertOk();
});

it('interdit la zone control à un autre rôle', function () {
    $user = User::factory()->create(['role' => 'preparer']);
    $token = $user->createToken('t')->plainTextToken;

    $this->withToken($token)->getJson('/api/v1/control/ping')->assertForbidden();
});

it('révoque le token à la déconnexion', function () {
    /** @var User $this->owner */
    $token = $this->owner->createToken('t')->plainTextToken;

    $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();

    expect(PersonalAccessToken::count())->toBe(0);
});
