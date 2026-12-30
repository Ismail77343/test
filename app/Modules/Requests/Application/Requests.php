<?php

namespace App\Modules\Requests\Application;

use App\Models\User;
use App\Modules\Notifications\Application\Outbox;
use App\Modules\Payments\Application\Checkout;
use App\Modules\Pricing\Domain\Pricing;
use App\Modules\Routing\Domain\LocationProvider;
use App\Modules\Routing\Domain\MatchSuppliers;
use App\Modules\Settings\Application\Configuration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class Requests
{
    public function create(User $u, array $d): int
    {
        abort_unless(in_array($u->kind, ['customer', 'workshop']) || $u->can('operate'), 403);
        $data = Validator::make($d, ['intent' => 'sometimes|in:purchase,inquiry', 'share_vin' => 'sometimes|boolean', 'trim' => 'nullable|string|max:80', 'engine' => 'nullable|string|max:120', 'items.*.position' => 'nullable|string|max:60', 'make' => 'required|string|max:60', 'model' => 'required|string|max:60', 'year' => 'required|integer|min:1950|max:'.(date('Y') + 1), 'vin' => 'nullable|alpha_num|max:17', 'city' => 'required|string|max:60', 'address' => 'nullable|string|max:200', 'note' => 'nullable|string|max:200', 'items' => 'required|array|min:1|max:25', 'items.*.name' => 'required|string|max:100', 'items.*.qty' => 'required|integer|min:1|max:100', 'items.*.oem' => 'nullable|string|max:50', 'items.*.quality' => 'required|string|max:50', 'items.*.photo' => 'nullable|regex:/^[a-zA-Z0-9.]+$/', 'terms' => 'accepted'])->validate();
        $r = Configuration::read();
        $own = $u->kind === 'workshop' && empty($d['phone']);
        $customer = ($u->kind === 'customer' || $own) ? $u : User::where(['phone' => $d['phone'] ?? '', 'kind' => 'customer', 'status' => 'active'])->firstOrFail();
        $shop = $u->kind === 'workshop' ? $u : (! empty($d['code']) ? User::where(['code' => $d['code'], 'kind' => 'workshop', 'status' => 'active'])->firstOrFail() : null);
        abort_if($shop && $u->kind !== 'workshop' && ! $r['sharing'], 422, 'الإحالات معطلة');
        $data['source'] = $own ? 'workshop' : ($shop ? 'referral' : 'direct');
        $rules = array_intersect_key($r, array_flip(['commission', 'reward', 'margin', 'bonus', 'threshold', 'inquiry', 'fee', 'fixed', 'tax', 'shipping', 'discount', 'coupon', 'returnDays']));
        $rules['workshopReward'] = $shop?->profile['reward'] ?? null;
        $rules['agreements'] = User::whereIn('kind', ['shop', 'warehouse', 'individual', 'wholesale', 'salvage'])->get()->mapWithKeys(fn ($p) => [$p->id => array_intersect_key($p->profile ?? [], array_flip(['margin', 'commission']))])->filter()->all();
        $data['rules'] = json_encode($rules);
        $items = array_map(fn ($item) => array_intersect_key($item, array_flip(['name', 'quality', 'qty', 'photo', 'oem', 'position'])), $data['items']);
        unset($data['items'],$data['terms']);
        $id = DB::table('orders')->insertGetId(array_filter($data, fn ($v) => $v !== null) + ['customer' => $customer->id, 'workshop' => $shop?->id, 'created_at' => now(), 'updated_at' => now()]);
        foreach ($items as $i) {
            DB::table('items')->insert($i + ['order_id' => $id, 'created_at' => now()]);
        }
        if (($data['intent'] ?? 'purchase') === 'inquiry' && $r['inquiry']) {
            abort_unless($customer->id === $u->id, 403);
            $payment = app(Checkout::class)->process($u, DB::table('orders')->find($id), ['category' => 'inquiry', 'reference' => 'inquiry-'.Str::uuid(), 'due' => (int) ($d['due'] ?? -1)]);
            abort_unless($payment['status'] === 'success', 422);
        }
        $this->route(DB::table('orders')->find($id));
        Outbox::send($customer->id, $id, 'بدأ البحث عن قطعك');

        return $id;
    }

    public function route(object $o, bool $wide = false, ?int $target = null): void
    {
        abort_unless(in_array($o->status, ['search', 'offers']), 409);
        $suppliers = User::where('status', 'active')->get()->filter->supplier();
        $map = app(LocationProvider::class);
        $ids = $target ? [$suppliers->firstWhere('id', $target)?->id] : MatchSuppliers::rank($suppliers->map(fn ($s) => ['id' => $s->id, 'profile' => array_replace($s->profile ?? [], ['km' => $map->distance($o->city, $o->address, $s->profile ?? [])]), 'city' => $s->city])->all(), $o->city, $o->make, Configuration::read(), $wide);
        foreach (array_filter($ids) as $id) {
            if (DB::table('invitations')->insertOrIgnore(['order_id' => $o->id, 'supplier' => $id, 'created_at' => now()])) {
                Outbox::send($id, $o->id, 'طلب تسعير جديد');
            }
        }
        if ($wide) {
            DB::table('orders')->where('id', $o->id)->update(['expanded_at' => now()]);
        }
    }

    public function quote(User $u, object $o, object $item, array $d): int
    {
        abort_unless($u->supplier() || $u->can('price'), 403);
        abort_unless(in_array($o->status, ['search', 'offers']) && $item->status === 'search', 409);
        $supplier = $u->supplier() ? $u->id : (int) ($d['supplier'] ?? 0);
        abort_unless(DB::table('invitations')->where(['supplier' => $supplier, 'order_id' => $o->id])->exists(), 403);
        $v = Validator::make($d, ['cost' => 'required|numeric|min:1|max:1000000', 'brand' => 'required|string|max:80', 'quality' => 'required|string|max:50', 'stock' => 'required|integer|min:'.$item->qty.'|max:100000', 'minutes' => 'required|integer|min:1|max:99999', 'warranty' => 'required|integer|min:0|max:3650', 'photo' => 'nullable|regex:/^[a-zA-Z0-9.]+$/'])->validate();
        $r = Configuration::read();
        $v['cost'] = (int) round($v['cost'] * 100);
        $r['margin'] = json_decode($o->rules ?? '{}', true)['agreements'][$supplier]['margin'] ?? json_decode($o->rules ?? '{}')->margin ?? $r['margin'];
        $v['price'] = Pricing::price($v['cost'], $r);
        $id = DB::table('quotes')->insertGetId($v + ['supplier' => $supplier, 'item_id' => $item->id, 'created_at' => now(), 'expires_at' => now()->addHours((int) $r['hours'])]);

        return $id;
    }

    public function approve(User $u, object $o, object $item, array $d): void
    {
        abort_unless($u->can('price'), 403);
        abort_unless(in_array($o->status, ['search', 'offers']) && $item->status === 'search', 409);
        $q = DB::table('quotes')->where('item_id', $item->id)->where('expires_at', '>', now())->find($d['quote'] ?? 0);
        abort_unless($q, 422);
        $price = isset($d['price']) ? (int) round((float) $d['price'] * 100) : $q->price;
        abort_unless($price >= ($u->can('manage') ? 1 : $q->cost) && $price <= 200000000, 422, 'راجع هامش السعر');
        DB::table('quotes')->where('id', $q->id)->update(['price' => $price, 'approved' => true]);
        DB::table('orders')->where('id', $o->id)->update(['status' => 'offers', 'updated_at' => now()]);
        Outbox::send($o->customer, $o->id, 'وصل عرض جديد لقطعة '.$item->name);
    }
}
