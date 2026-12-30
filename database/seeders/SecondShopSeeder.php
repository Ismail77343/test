<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

final class SecondShopSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'testing')) {
            return;
        }
        $p = User::firstOrCreate(['email' => 'shop2@demo.test'], ['name' => 'محل المسار', 'kind' => 'shop', 'code' => 'LDW2013', 'phone' => '0500000013', 'password' => Str::random(36), 'profile' => ['km' => 12, 'open' => true]]);
        $p->assignRole('shop');
    }
}
