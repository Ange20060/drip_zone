<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Support\Facades\Hash;

it('creates only the configured owner account', function () {
    $previous = [];

    foreach ([
        'OWNER_NAME' => 'Propriétaire Drip Zone',
        'OWNER_EMAIL' => 'owner@dripzone.test',
        'OWNER_PASSWORD' => 'mot-de-passe-test-123',
    ] as $key => $value) {
        $previous[$key] = [
            'getenv' => getenv($key),
            'env' => $_ENV[$key] ?? null,
            'server' => $_SERVER[$key] ?? null,
        ];
        putenv("{$key}={$value}");
        $_ENV[$key] = $value;
        $_SERVER[$key] = $value;
    }

    try {
        $this->seed(DatabaseSeeder::class);
    } finally {
        foreach ($previous as $key => $values) {
            $values['getenv'] === false ? putenv($key) : putenv("{$key}={$values['getenv']}");

            if ($values['env'] === null) {
                unset($_ENV[$key]);
            } else {
                $_ENV[$key] = $values['env'];
            }

            if ($values['server'] === null) {
                unset($_SERVER[$key]);
            } else {
                $_SERVER[$key] = $values['server'];
            }
        }
    }

    $owner = User::where('email', 'owner@dripzone.test')->firstOrFail();

    expect($owner->name)->toBe('Propriétaire Drip Zone')
        ->and($owner->role)->toBe('owner')
        ->and(Hash::check('mot-de-passe-test-123', $owner->password))->toBeTrue();

    $this->assertDatabaseMissing('users', ['email' => 'test@example.com']);
});
