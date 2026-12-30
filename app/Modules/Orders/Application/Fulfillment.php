<?php

namespace App\Modules\Orders\Application;

use App\Models\User;
use App\Modules\Notifications\Application\Outbox;
use App\Modules\Orders\Domain\ItemWorkflow;
use App\Modules\Settlements\Domain\Ledger;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;

class Fulfillment
{
    public function __construct(private Ledger $ledger) {}

    public function handle(User $u, object $o, object $i, string $action, array $d): void
    {
        $q = $i->chosen ? DB::table('quotes')->find($i->chosen) : null;
        $owner = $o->customer === $u->id;
        $vendor = $q?->supplier === $u->id;
        $a = json_decode($i->allocation ?? '{}');
        $line = DB::table('items')->where('id', $i->id);
        if ($action === 'rate') {
            abort_unless($owner && $i->status === 'delivered' && in_array((int) $d['rating'], range(1, 5)), 403);
            $line->update(['rating' => (int) $d['rating']]);

            return;
        }
        if ($action === 'ticket') {
            abort_unless($owner || $vendor || $u->can('operate'), 403);
            $type = $d['type'] ?? 'issue';
            abort_unless(in_array($type, ['issue', 'return', 'exchange', 'message', 'note']) && is_string($d['body'] ?? null) && trim($d['body']) !== '' && mb_strlen($d['body']) <= 250, 422);
            if ($type === 'note') {
                abort_unless($u->can('operate'), 403);
            }
            if (in_array($type, ['return', 'exchange'])) {
                abort_if($type === 'exchange' && $i->status !== 'delivered', 409);
                abort_unless($owner && $q && ! in_array($i->status, ['refunded', 'cancelled']), 409);
                if ($i->status === 'delivered') {
                    abort_if(now()->subDays((int) json_decode($o->rules)->returnDays)->gt($i->updated_at), 422, 'انتهت مهلة الإرجاع');
                }
                abort_if(DB::table('tickets')->where(['item_id' => $i->id, 'status' => 'open'])->whereIn('type', ['return', 'exchange'])->exists(), 409);
            }
            DB::table('tickets')->insert(['author' => $u->id, 'item_id' => $i->id, 'type' => $type, 'body' => $d['body'], 'created_at' => now()]);

            return;
        }
        if ($action === 'resolve') {
            abort_unless($u->can('operate') || $u->can('finance'), 403);
            $ticket = DB::table('tickets')->where(['item_id' => $i->id, 'status' => 'open'])->find($d['ticket']);
            abort_unless($ticket, 409);
            $accept = ! empty($d['approve']);
            DB::table('tickets')->where('id', $ticket->id)->update(['status' => $accept ? 'accepted' : 'rejected', 'response' => mb_substr($d['response'] ?? '', 0, 250), 'updated_at' => now()]);
            Outbox::send($ticket->author, $o->id, $accept ? 'تم قبول الطلب' : 'تم رفض الطلب');
            if ($accept && $ticket->type === 'exchange') {
                abort_unless($u->can('operate') && $q && $i->status === 'delivered', 409);
                $line->update(['status' => 'paid', 'pin' => encrypt((string) random_int(100000, 999999)), 'updated_at' => now()]);
                DB::table('orders')->where('id', $o->id)->update(['status' => 'paid']);
                Outbox::send($q->supplier, $o->id, 'طلب استبدال معتمد');

                return;
            }
            if (! $accept || $ticket->type !== 'return') {
                return;
            }
            abort_unless($u->can('finance') && $q && $i->status !== 'refunded', 403);
            $next = 'refunded';
            $this->entry($o->customer, $i->id, 'refund', $a->wallet);
            DB::table('payments')->insert(['order_id' => $o->id, 'reference' => 'refund-'.$i->id, 'amount' => -($a->total - $a->wallet), 'status' => 'success', 'category' => 'refund', 'created_at' => now()]);
            if (DB::table('entries')->where(['item_id' => $i->id, 'type' => 'sale'])->exists()) {
                $this->entry($q->supplier, $i->id, 'reversal', -$a->supplier);
                $this->entry($o->workshop, $i->id, 'reversal', -$a->reward);
            }
        } elseif ($action === 'cancel') {
            abort_unless(($owner || $u->can('operate')) && $i->status === 'search', 409);
            $next = 'cancelled';
        } else {
            abort_unless($vendor, 403);
            $next = ItemWorkflow::next($action, $i->status, $o->method ?? '');
            abort_unless($next, 409);
            if ($next === 'delivered') {
                RateLimiter::hit('deliver:'.$u->id.':'.$i->id, 300);
                abort_unless(hash_equals(decrypt($i->pin), (string) ($d['pin'] ?? '')), 422, 'رمز الاستلام غير صحيح');
                if (! DB::table('entries')->where(['item_id' => $i->id, 'type' => 'sale'])->exists()) {
                    $this->entry($q->supplier, $i->id, 'sale', $a->supplier);
                    $this->entry($o->workshop, $i->id, 'reward', $a->reward);
                    Outbox::send($o->workshop, $o->id, 'تم اعتماد مكافأة الورشة');
                }
            }
        }
        $line->update(['status' => $next, 'updated_at' => now()]);
        $states = DB::table('items')->where('order_id', $o->id)->pluck('status')->all();
        $status = ItemWorkflow::aggregate($states, $o->status);
        DB::table('orders')->where('id', $o->id)->update(['status' => $status, 'updated_at' => now()]);
        $labels = ['paid' => 'مدفوع', 'ready' => 'جاهز', 'shipping' => 'خرج للتوصيل', 'delivered' => 'تم التسليم', 'cancelled' => 'ملغى', 'refunded' => 'استرداد'];
        Outbox::send($o->customer, $o->id, $i->name.' • '.$labels[$next]);
    }

    private function entry($user, $item, $type, $amount): void
    {
        if (! $user || ! $amount) {
            return;
        }
        $this->ledger->record($user, $item, $type, $amount, "$type-$item-$user");
    }
}
