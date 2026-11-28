<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as BaseUser;
use Laravel\Sanctum\HasApiTokens;

class User extends BaseUser
{
    use HasApiTokens, HasFactory;

    public const ROLE_OWNER = 'owner';
    // Rôles futurs : manager, finance, marketing, preparer, courier

    protected $fillable = ['name', 'email', 'password', 'role'];
    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return ['email_verified_at' => 'datetime', 'password' => 'hashed'];
    }

    /**
     * Determine whether the user has the owner role.
     */
    public function isOwner(): bool
    {
        return (string) $this->role === static::ROLE_OWNER;
    }
}
