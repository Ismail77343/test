<?php

namespace App\Modules\Reports\Application;

use App\Models\User;
use App\Modules\Routing\Application\ExpandSearch;
use App\Modules\Routing\Domain\LocationProvider;
use App\Modules\Settings\Application\Configuration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Spatie\Permission\Models\Role;

final class Workspace
{
    public function read(?User $u): array
    {
        $r = Configuration::read();
        $public = array_intersect_key($r, array_flip(['font', 'sharing', 'sla', 'sound', 'name', 'color', 'logo', 'headline', 'intro', 'faq', 'terms', 'contact', 'privacy', 'refund', 'delivery', 'payments', 'wallet', 'inquiry', 'fixed', 'fee', 'shipping', 'tax']));
        $out = ['settings' => $public, 'catalog' => DB::table('catalog')->when(! $u?->can('manage'), fn ($q) => $q->where('active', 1)->where('type', '!=', 'stock'))->get(), 'demo' => app()->environment('local', 'testing')];
        if (! $u) {
            return $out;
        }
        abort_unless($u->status === 'active', 403);
        $admin = $u->can('manage');
        $finance = $u->can('finance');
        $ops = $u->can('operate');
        $price = $u->can('price');
        $agent = $u->can('field');
        $staff = $finance || $ops || $price;
        if ($admin) {
            $out['settings'] = $r;
        }
        if (app()->environment('local') && cache()->add('expand-search', true, 60)) {
            app(ExpandSearch::class)();
        }
        $out['banners'] = DB::table('banners')->when(! $admin, fn ($q) => $q->where('role', $u->kind))->get();
        $out['branches'] = DB::table('branches')->when(! $admin, fn ($q) => $q->where('user_id', $u->id))->get();
        $out['withdrawals'] = DB::table('withdrawals')->when(! $finance, fn ($q) => $q->where('user_id', $u->id))->latest('id')->get();
        $out['user'] = $u->only('name', 'id', 'kind', 'code', 'phone', 'city', 'profile', 'iban') + ['permissions' => $u->getAllPermissions()->pluck('name')];
        $out['notices'] = DB::table('notices')->when(! $admin, fn ($q) => $q->where('user_id', $u->id)->where('channel', 'inbox'))->latest('id')->limit(80)->get();
        $people = User::all()->keyBy('id');
        if ($staff || $agent) {
            $out['people'] = $people->filter(fn ($p) => $admin || $staff || $p->supplier() || $p->kind === 'workshop')->map(fn ($p) => $p->only('id', 'name', 'city', 'phone', 'kind', 'status', 'profile', 'code') + ($finance ? ['iban' => $p->iban] : []))->values();
        }
        if ($agent) {
            $out['visits'] = DB::table('visits')->when(! $admin, fn ($q) => $q->where('agent', $u->id))->latest('id')->get();
        }
        if ($admin) {
            $out['roles'] = Role::with('permissions')->get()->mapWithKeys(fn ($r) => [$r->name => $r->permissions->pluck('name')]);
            $out['audit'] = DB::table('activity_log')->select('id', 'created_at', 'causer_id', 'description', 'properties')->latest('id')->limit(100)->get();
        }
        $out['entries'] = DB::table('entries')->when(! $finance, fn ($q) => $q->where('user_id', $u->id))->latest('id')->get();
        if ($finance || in_array($u->kind, ['customer', 'workshop'])) {
            $out['payments'] = DB::table('payments')->when(! $finance, fn ($q) => $q->whereIn('order_id', DB::table('orders')->where('customer', $u->id)->select('id')))->latest('id')->get();
        }
        $orders = DB::table('orders')->when(! $staff, function ($q) use ($u) {
            if ($u->supplier()) {
                $q->whereIn('id', DB::table('invitations')->select('order_id')->where('supplier', $u->id));
            } elseif ($u->kind === 'workshop') {
                $q->where('workshop', $u->id);
            } else {
                $q->where('customer', $u->id);
            }
        })->latest('id')->get();
        $ids = $orders->pluck('id');
        $items = DB::table('items')->whereIn('order_id', $ids)->get();
        $quotes = DB::table('quotes')->whereIn('item_id', $items->pluck('id'))->when($u->supplier(), fn ($q) => $q->where('supplier', $u->id))->when(! $staff && ! $u->supplier(), fn ($q) => $q->where('approved', true))->get()->groupBy('item_id');
        $tickets = DB::table('tickets')->whereIn('item_id', $items->pluck('id'))->when(! $ops && ! $finance, fn ($q) => $q->where('author', $u->id))->get()->groupBy('item_id');
        $invitations = DB::table('invitations')->whereIn('order_id', $ids)->get()->groupBy('order_id');
        $lines = $items->groupBy('order_id');
        foreach ($orders as $o) {
            $o->isOwner = $o->customer === $u->id;
            if (! $o->isOwner && ! $staff && ! $u->supplier()) {
                unset($o->address);
            }
            $o->inquiryFee = json_decode($o->rules ?? '{}')->inquiry ?? $r['inquiry'];
            if (! $o->isOwner && ! $staff && (! $o->share_vin || ! $u->supplier())) {
                unset($o->vin);
            }
            $o->items = $lines[$o->id] ?? [];
            $o->bill = json_decode($o->bill ?? 'null');
            $o->suppliers = $staff ? ($invitations[$o->id] ?? collect())->pluck('supplier') : [];
            if ($ops && app()->environment('local', 'testing')) {
                $o->links = ($invitations[$o->id] ?? collect())->mapWithKeys(fn ($inv) => [$inv->supplier => URL::temporarySignedRoute('supplier.invite', now()->addMinutes(30), ['invitation' => $inv->id])]);
            }
            $o->invited = count($invitations[$o->id] ?? []);
            $o->workshopName = $people[$o->workshop]->name ?? '';
            if ($staff) {
                $o->client = $people[$o->customer]->name;
            }
            if (! $staff && $o->customer !== $u->id) {
                unset($o->customer,$o->employee,$o->workshop,$o->note);
            }
            unset($o->rules);
            $won = false;
            foreach ($o->items as $i) {
                $i->quotes = $quotes[$i->id] ?? [];
                $i->tickets = $tickets[$i->id] ?? [];
                if ($i->pin && $o->isOwner && in_array($i->status, ['ready', 'shipping'])) {
                    $i->pin = decrypt($i->pin);
                } else {
                    unset($i->pin);
                }
                $a = json_decode($i->allocation ?? 'null');
                if ($a && in_array($i->status, ['paid', 'ready', 'shipping'])) {
                    if ($u->kind === 'workshop') {
                        $i->pending = $a->reward;
                    }
                    if ($u->supplier() && collect($i->quotes)->contains('id', $i->chosen)) {
                        $i->pending = $a->supplier;
                    }
                }
                if ($finance) {
                    $i->allocation = $a;
                } else {
                    unset($i->allocation);
                }
                $own = false;
                foreach ($i->quotes as $q) {
                    $s = $people[$q->supplier];
                    $q->name = $s->name;
                    $q->distance = app(LocationProvider::class)->distance($o->city, $o->address ?? null, $s->profile ?? []);
                    $q->valid = $s->status === 'active' && $q->expires_at > now()->toDateTimeString();
                    if ($i->chosen === $q->id) {
                        $own = $won = true;
                        $q->address = $s->profile['address'] ?? $s->city;
                    }
                    if (! $price && ! $finance && ! $u->supplier()) {
                        unset($q->cost);
                    }
                    if ($u->supplier()) {
                        unset($q->price);
                    }
                }
                if ($u->supplier() && ! $own && $i->chosen) {
                    $i->status = 'lost';
                    unset($i->chosen);
                }
            }
            if ($u->supplier()) {
                unset($o->bill,$o->credit,$o->workshopName,$o->invited);
                if (! $won || $o->method !== 'delivery') {
                    unset($o->address);
                }
            }
        }
        if ($limit = session('limited')) {
            abort_unless($limit['until'] >= now()->timestamp, 403);
            $orders = $orders->where('id', $limit['order'])->values();
            $out['banners'] = DB::table('banners')->when(! $admin, fn ($q) => $q->where('role', $u->kind))->get();
            $out['branches'] = DB::table('branches')->when(! $admin, fn ($q) => $q->where('user_id', $u->id))->get();
            $out['withdrawals'] = DB::table('withdrawals')->when(! $finance, fn ($q) => $q->where('user_id', $u->id))->latest('id')->get();
            $out['user'] = array_intersect_key($out['user'], array_flip(['id', 'name', 'kind', 'permissions']));
            $out['branches'] = $out['withdrawals'] = $out['entries'] = $out['notices'] = [];
            $out['limited'] = true;
        }
        $out['orders'] = $orders;

        return $out;
    }
}
