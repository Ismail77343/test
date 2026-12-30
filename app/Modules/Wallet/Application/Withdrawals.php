<?php

namespace App\Modules\Wallet\Application;

use App\Models\User;
use App\Modules\Settings\Application\Configuration;
use App\Modules\Settlements\Domain\Ledger;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

final class Withdrawals
{
    public function __construct(private Ledger $ledger) {}

    public function handle(User $u, string $action, array $d): void
    {
        if ($action === 'withdraw') {
            abort_unless(($u->supplier() || $u->kind === 'workshop') && Configuration::read()['wallet'], 403);
            Validator::make($d, ['amount' => 'required|numeric|min:0.01|max:1000000'])->validate();
            $amount = (int) round($d['amount'] * 100);
            User::whereKey($u->id)->lockForUpdate()->firstOrFail();
            abort_if($amount > $this->ledger->balance($u->id), 422, 'المبلغ يتجاوز المتاح');
            $id = DB::table('withdrawals')->insertGetId(['user_id' => $u->id, 'amount' => $amount, 'created_at' => now()]);
            $this->ledger->record($u->id, null, 'reserve', -$amount, 'reserve-'.$id);

            return;
        }
        abort_unless($u->can('finance'), 403);
        $v = Validator::make($d, ['id' => 'required|integer', 'status' => 'required|in:paid,rejected', 'reference' => 'required_if:status,paid|nullable|alpha_dash|max:80|unique:entries,reference'])->validate();
        $row = DB::table('withdrawals')->lockForUpdate()->find($v['id']);
        abort_unless($row && $row->status === 'pending', 409);
        User::whereKey($row->user_id)->lockForUpdate()->firstOrFail();
        $paid = $v['status'] === 'paid';
        abort_if($paid && $this->ledger->balance($row->user_id) < 0, 409, 'راجع الرصيد بعد الاسترداد');
        $this->ledger->record($row->user_id, null, 'release', $row->amount, 'release-'.$row->id);
        if ($paid) {
            $this->ledger->record($row->user_id, null, 'transfer', -$row->amount, $v['reference']);
        }
        DB::table('withdrawals')->where('id', $row->id)->update(['status' => $v['status'], 'reference' => $paid ? $v['reference'] : null, 'updated_at' => now()]);
    }
}
