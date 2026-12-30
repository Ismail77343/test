<?php

namespace App\Models;

use Filament\Models\Contracts\FilamentUser;
use Filament\Panel;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable implements FilamentUser
{
    use HasApiTokens, HasRoles;

    protected $guard_name = 'web';

    protected $guarded = ['id'];

    protected $hidden = ['password', 'remember_token', 'iban', 'profile'];

    protected $casts = ['password' => 'hashed', 'iban' => 'encrypted', 'profile' => 'array'];

    public function canAccessPanel(Panel $panel): bool
    {
        return $this->status === 'active' && $this->can('manage');
    }

    public function supplier(): bool
    {
        return in_array($this->kind, ['shop', 'warehouse', 'individual', 'salvage', 'wholesale']);
    }
}
