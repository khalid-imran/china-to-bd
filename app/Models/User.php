<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Database\Eloquent\Relations\HasMany;

class User extends Authenticatable
{
    public const UPDATED_AT = null;

    protected $fillable = ['name', 'phone', 'email', 'password_hash', 'role'];

    protected $hidden = ['password_hash', 'remember_token'];

    /** Column that holds the bcrypt hash (same name as the Next.js version). */
    protected $authPasswordName = 'password_hash';

    public function getAuthPassword(): string
    {
        return (string) $this->password_hash;
    }

    public function isAdmin(): bool
    {
        return $this->role === 'ADMIN';
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }
}
