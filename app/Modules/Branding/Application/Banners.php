<?php

namespace App\Modules\Branding\Application;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

final class Banners
{
    public function save(User $actor, array $data): void
    {
        abort_unless($actor->can('manage'), 403);
        $v = Validator::make($data, ['role' => 'required|exists:roles,name', 'title' => 'required|string|max:120', 'description' => 'required|string|max:240', 'button' => 'required|string|max:70', 'image' => ['required', 'string', 'max:240', 'regex:~^/(parts\.webp|media/[a-zA-Z0-9]+\.(webp|png|jpg|jpeg))$~'], 'target' => 'required|in:orders,new,money,account,offers,returns,settings', 'active' => 'required|boolean'])->validate();
        abort_if($v['target'] === 'settings' && $v['role'] !== 'admin', 422);
        abort_if($v['target'] === 'new' && ! in_array($v['role'], ['customer', 'workshop', 'admin', 'operations']), 422);
        DB::table('banners')->updateOrInsert(['role' => $v['role']], $v + ['updated_at' => now()]);
    }
}
