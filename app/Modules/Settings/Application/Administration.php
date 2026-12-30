<?php

namespace App\Modules\Settings\Application;

use App\Models\User;
use App\Modules\Branches\Application\Branches;
use App\Modules\Branding\Application\Banners;
use App\Modules\Identity\Application\Accounts;
use App\Modules\Settlements\Domain\Ledger;
use App\Modules\Wallet\Application\Withdrawals;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;

class Administration
{
    public function __construct(private Ledger $ledger) {}

    public function run(User $u, string $action, array $d): void
    {
        if ($action === 'branch') {
            app(Branches::class)->save($u, $d);

            return;
        }
        if ($action === 'banner') {
            app(Banners::class)->save($u, $d);

            return;
        }
        if (in_array($action, ['withdraw', 'payout'])) {
            app(Withdrawals::class)->handle($u, $action, $d);

            return;
        }
        if ($action === 'profile') {
            app(Accounts::class)->profile($u, $d);

            return;
        }
        if ($action === 'visit') {
            abort_unless($u->can('field'), 403);
            $v = Validator::make($d, ['partner' => 'required|exists:users,id', 'location' => 'required|string|max:180', 'document' => 'nullable|regex:/^[a-zA-Z0-9.]+$/', 'note' => 'required|string|max:200'])->validate();
            DB::table('visits')->insert($v + ['agent' => $u->id, 'created_at' => now()]);

            return;
        }
        if ($action === 'settle') {
            abort_unless($u->can('finance'), 403);
            $v = Validator::make($d, ['user' => 'required|integer', 'amount' => 'required|numeric|min:0.01|max:10000000', 'reference' => 'required|alpha_dash|min:4|max:80|unique:entries,reference'])->validate();
            $p = User::lockForUpdate()->findOrFail($v['user']);
            $amount = (int) round(100 * $v['amount']);
            abort_unless(($p->supplier() || $p->kind === 'workshop') && $this->ledger->balance($p->id) >= $amount, 422, 'المبلغ يتجاوز المستحق');
            $this->ledger->record($p->id, null, 'transfer', -$amount, $v['reference']);

            return;
        }
        abort_unless($u->can('manage'), 403);
        switch ($action) {
            case 'settings':
                $old = Configuration::read();
                $values = array_intersect_key($d, $old);
                if (array_intersect(array_keys($values), ['commission', 'reward', 'inquiry', 'margin', 'fee', 'fixed', 'shipping', 'tax', 'bonus', 'threshold', 'discount'])) {
                    Validator::make($d, ['reason' => 'required|string|max:200'])->validate();
                }
                Configuration::save($d);
                activity()->causedBy($u)->withProperties(['before' => array_intersect_key($old, $values), 'after' => $values, 'reason' => $d['reason'] ?? ''])->log('settings-change');
                break;
            case 'role':
                abort_unless(in_array($d['role'], ['operations', 'pricing', 'finance', 'field']), 422);
                $role = Role::findByName($d['role'], 'web');
                $role->syncPermissions(array_intersect($d['permissions'], ['operate', 'finance', 'field', 'price']));
                break;
            case 'employee':
                $v = Validator::make($d, ['name' => 'required|string|max:80', 'phone' => 'required|regex:/^05[0-9]{8}$/|unique:users', 'kind' => 'required|in:operations,finance,pricing,field'])->validate();
                User::create($v + ['code' => strtoupper(Str::random(10)), 'password' => Str::random(36), 'email' => $v['phone'].'@example.test'])->assignRole($v['kind']);
                break;
            case 'account':
                $p = User::findOrFail($d['user']);
                abort_if($p->id === $u->id || $p->kind === 'admin', 403);
                if (isset($d['status'])) {
                    abort_unless(in_array($d['status'], ['active', 'blocked', 'pending']), 422);
                    $p->status = $d['status'];
                }
                if (! empty($d['rotate'])) {
                    $p->code = strtoupper(Str::random(9));
                }
                $agreement = Validator::make($d, ['margin' => 'nullable|numeric|min:0|max:100', 'commission' => 'nullable|numeric|min:0|max:100', 'reward' => 'nullable|numeric|min:0|max:100'])->validate();
                $p->profile = array_replace($p->profile ?? [], $agreement);
                app(Accounts::class)->profile($p, $d);
                break;
            case 'catalog':
                $v = Validator::make($d, ['type' => 'required|in:vehicle,part,city,stock,banner,category,position,trim', 'name' => 'required|string|max:120', 'details' => 'nullable|string|max:240', 'active' => 'boolean'])->validate();
                $v['details'] = $v['details'] ?? '';
                DB::table('catalog')->updateOrInsert(['type' => $v['type'], 'name' => $v['name']], $v + ['updated_at' => now()]);
                break;
            default:abort(404);
        }
    }
}
