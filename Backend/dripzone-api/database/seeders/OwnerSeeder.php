<?php
namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class OwnerSeeder extends Seeder
{
    public function run(): void
    {
        $email = env('OWNER_EMAIL');
        $password = env('OWNER_PASSWORD');

        if (! $email || ! $password || strlen($password) < 12) {
            $this->command->error('Définir OWNER_EMAIL et OWNER_PASSWORD (12 caractères min.) dans .env');
            return;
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
