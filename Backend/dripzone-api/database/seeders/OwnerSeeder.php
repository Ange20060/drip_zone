<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use InvalidArgumentException;

class OwnerSeeder extends Seeder
{
    public function run(): void
    {
        $email = env('OWNER_EMAIL');
        $password = env('OWNER_PASSWORD');

        if (! is_string($email) || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new InvalidArgumentException('Définir une adresse OWNER_EMAIL valide dans .env.');
        }

        if (! is_string($password) || strlen($password) < 12) {
            throw new InvalidArgumentException('Définir OWNER_PASSWORD avec au moins 12 caractères dans .env.');
        }

        $now = now();

        DB::table('users')->updateOrInsert(
            ['email' => strtolower($email)],
            [
                'name' => env('OWNER_NAME', 'Propriétaire'),
                'password' => Hash::make($password),
                'role' => 'owner',
                'created_at' => $now,
                'updated_at' => $now,
            ],
        );
    }
}
