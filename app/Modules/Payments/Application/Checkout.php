<?php

namespace App\Modules\Payments\Application;

use App\Models\User;
use App\Modules\Notifications\Application\Outbox;
use App\Modules\Payments\Domain\Gateway;
use App\Modules\Pricing\Domain\Pricing;
use App\Modules\Settings\Application\Configuration;
use App\Modules\Settlements\Domain\Ledger;
use Illuminate\Support\Facades\DB;

class Checkout
{
    public function __construct(private Gateway $gateway, private Ledger $ledger) {}

    public function process(User $u, object $o, array $d, bool $preview = false): array
    {
        abort_unless($o->customer === $u->id, 403);
        $ref = $d['reference'] ?? '';
        if (! $preview) {
            abort_unless(is_string($ref) && preg_match('/^[\w-]{8,80}$/', $ref), 422);
            $old = DB::table('payments')->where('reference', $ref)->first();
            if ($old) {
                abort_unless($old->order_id === $o->id, 409);

                return ['status' => $old->status];
            }
        }
        abort_unless(in_array($o->status, ['offers', 'search']), 409, 'الطلب مغلق');
        $r = Configuration::read();
        $saved = json_decode($o->rules ?? '{}', true);
        $r = array_replace($r, array_intersect_key($saved, array_flip(['commission', 'reward', 'margin', 'bonus', 'threshold', 'inquiry', 'fee', 'fixed', 'tax', 'shipping', 'discount', 'coupon', 'returnDays', 'legacy'])));
        $fee = ($d['category'] ?? '') === 'inquiry';
        abort_unless($r['payments'] || $preview, 422, 'الدفع معطل');
        $delivery = ($d['method'] ?? '') === 'delivery';
        $values = $quotes = [];
        if ($fee) {
            abort_if($o->credit || ! $r['inquiry'], 409);
            $amount = $r['inquiry'] * 100;
        } else {
            abort_if($delivery && (! $r['delivery'] || ! $o->address), 422, 'أدخل العنوان عند إنشاء الطلب أو اختر الاستلام');
            $items = DB::table('items')->where(['order_id' => $o->id, 'status' => 'search'])->get();
            foreach ($items as $item) {
                $q = DB::table('quotes')->where(['item_id' => $item->id, 'approved' => 1])->where('stock', '>=', $item->qty)->where('expires_at', '>', now())->find((int) ($d['choices'][$item->id] ?? 0));
                abort_unless($q && User::where(['id' => $q->supplier, 'status' => 'active'])->exists(), 422, 'اختر عرضاً متاحاً لكل قطعة');
                $quotes[$item->id] = $q;
                $values[$item->id] = $q->price * $item->qty;
            }
            abort_unless($values, 422);
            $coupon = ! empty($d['coupon']);
            abort_if($coupon && $d['coupon'] !== $r['coupon'], 422, 'قسيمة غير صالحة');
            $bill = Pricing::bill($values, $r, $delivery, $o->credit, $coupon);
            $amount = $bill['total'];
        }
        User::whereKey($u->id)->lockForUpdate()->first();
        $balance = max(0, $this->ledger->balance($u->id));
        $wallet = (! $fee && $r['wallet'] && ! empty($d['wallet'])) ? min($amount, $balance) : 0;
        $amount -= $wallet;
        if ($preview && $fee) {
            return ['due' => $amount];
        }
        if ($preview) {
            return $bill + ['wallet' => $wallet, 'due' => $amount];
        }
        abort_unless((int) ($d['due'] ?? -1) === $amount, 409, 'تغير الإجمالي. راجع الفاتورة');
        $status = $this->gateway->charge($amount, $ref, $d['scenario'] ?? 'success');
        DB::table('payments')->where(['order_id' => $o->id, 'status' => 'pending'])->update(['status' => 'void']);
        DB::table('payments')->insert(['order_id' => $o->id, 'reference' => $ref, 'category' => $fee ? 'inquiry' : 'purchase', 'amount' => $amount, 'status' => $status, 'created_at' => now()]);
        if ($status !== 'success') {
            return compact('status');
        }
        if ($fee) {
            DB::table('orders')->where('id', $o->id)->update(['credit' => $amount]);

            return compact('status');
        }
        if ($wallet) {
            $this->ledger->record($u->id, null, 'debit', -$wallet, 'wallet-'.$ref);
        }
        $totals = Pricing::split($values, $bill['total']);
        $wallets = $bill['total'] ? Pricing::split($totals, $wallet) : array_fill_keys(array_keys($values), 0);
        $taxes = Pricing::split($values, $bill['tax']);
        $shipping = Pricing::split($values, $bill['shipping']);
        $rate = $o->workshop && DB::table('entries')->where('user_id', $o->workshop)->where('type', 'reward')->where('created_at', '>=', now()->startOfMonth())->sum('amount') >= $r['threshold'] * 100 ? $r['bonus'] : $r['reward'];
        if ($o->workshop) {
            $rate = $saved['workshopReward'] ?? $rate;
        }
        foreach ($items as $i) {
            $q = $quotes[$i->id];
            $base = ! empty($r['legacy']) ? $q->cost * $i->qty : $values[$i->id];
            $split = Pricing::distribution($base, $saved['agreements'][$q->supplier]['commission'] ?? $r['commission'], $o->workshop ? $rate : 0);
            $a = ['tax' => $taxes[$i->id], 'shipping' => $shipping[$i->id], 'total' => $totals[$i->id], 'wallet' => $wallets[$i->id], 'supplier' => $split['supplier'], 'reward' => $o->workshop ? Pricing::percent($values[$i->id], $rate) : 0];
            DB::table('items')->where('id', $i->id)->update(['chosen' => $q->id, 'status' => 'paid', 'allocation' => json_encode($a), 'pin' => encrypt((string) random_int(100000, 999999)), 'updated_at' => now()]);
            Outbox::send($q->supplier, $o->id, 'تم شراء '.$i->name);
        }
        DB::table('orders')->where('id', $o->id)->update(['status' => 'paid', 'method' => $delivery ? 'delivery' : 'pickup', 'bill' => json_encode($bill + ['wallet' => $wallet]), 'rules' => json_encode($r), 'updated_at' => now()]);
        Outbox::send($o->customer, $o->id, 'تم الدفع بنجاح');

        return compact('status');
    }
}
