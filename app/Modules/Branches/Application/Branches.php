<?php

namespace App\Modules\Branches\Application;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

final class Branches
{
    public function save(User $actor, array $data): void
    {
        $owner = $actor->can('manage') ? User::findOrFail($data['user'] ?? $actor->id) : $actor;
        abort_unless($owner->supplier() || in_array($owner->kind, ['workshop', 'admin']), 403);
        User::whereKey($owner->id)->lockForUpdate()->firstOrFail();
        $v = Validator::make($data, ['id' => 'nullable|integer', 'name' => 'required|string|max:100', 'city' => 'required|string|max:80', 'address' => 'required|string|max:180', 'active' => 'required|boolean', 'primary' => 'required|boolean'])->validate();
        $id = $v['id'] ?? null;
        unset($v['id']);
        $rows = DB::table('branches')->where('user_id', $owner->id);
        if ($id) {
            abort_unless((clone $rows)->find($id), 404);
        }
        if (! $v['active']) {
            $v['primary'] = false;
        }
        if ($v['primary']) {
            (clone $rows)->update(['primary' => false]);
        }
        if ($id) {
            (clone $rows)->where('id', $id)->update($v + ['updated_at' => now()]);
        } else {
            DB::table('branches')->insert($v + ['user_id' => $owner->id, 'created_at' => now()]);
        }
        $main = (clone $rows)->where('active', 1)->orderByDesc('primary')->orderBy('id')->first();
        if ($main) {
            DB::table('branches')->where('id', $main->id)->update(['primary' => true]);
            $owner->city = $main->city;
            $owner->profile = array_replace($owner->profile ?? [], ['address' => $main->address, 'open' => true]);
            $owner->save();
        } else {
            $owner->profile = array_replace($owner->profile ?? [], ['open' => false]);
            $owner->save();
        }
    }
}
