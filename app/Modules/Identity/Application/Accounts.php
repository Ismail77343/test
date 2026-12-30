<?php

namespace App\Modules\Identity\Application;

use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class Accounts
{
    const PARTNERS = ['workshop', 'shop', 'warehouse', 'individual', 'salvage', 'wholesale'];

    public function register(array $d, bool $client = false): User
    {
        $v = Validator::make($d, ['name' => 'required|string|max:100', 'phone' => 'required|regex:/^05[0-9]{8}$/|unique:users', 'city' => 'required|string|max:80', 'kind' => 'required|in:'.($client ? 'customer' : implode(',', self::PARTNERS))])->validate();
        $v += ['code' => strtoupper(Str::random(9)), 'password' => Str::random(40), 'email' => $v['phone'].'@example.test', 'status' => $client ? 'active' : 'pending'];
        $user = User::create($v);
        $user->assignRole($v['kind']);
        $this->profile($user, $d);

        return $user;
    }

    public function profile(User $user, array $d): void
    {
        $v = Validator::make($d, ['city' => 'sometimes|required|string|max:80', 'name' => 'sometimes|required|string|max:100', 'iban' => 'nullable|regex:/^SA[0-9]{22}$/', 'brands' => 'nullable|string|max:250', 'address' => 'nullable|string|max:180', 'hours' => 'nullable|string|max:100', 'license' => 'nullable|string|max:80', 'open' => 'sometimes|boolean', 'km' => 'sometimes|numeric|min:0|max:10000', 'specialty' => 'nullable|string|max:150', 'contact' => 'nullable|string|max:90'])->validate();
        foreach (['name', 'city', 'iban'] as $key) {
            if (isset($v[$key])) {
                $user->$key = $v[$key];
                unset($v[$key]);
            }
        }
        $user->profile = array_replace($user->profile ?? [], $v);
        $user->save();
    }
}
