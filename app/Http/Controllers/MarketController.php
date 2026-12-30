<?php

namespace App\Http\Controllers;

use App\Modules\Orders\Application\Fulfillment;
use App\Modules\Payments\Application\Checkout;
use App\Modules\Pricing\Domain\Pricing;
use App\Modules\Reports\Application\Workspace;
use App\Modules\Requests\Application\Requests;
use App\Modules\Settings\Application\Administration;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;

class MarketController
{
    public function state(Request $request, Workspace $workspace): array
    {
        return $workspace->read($request->user());
    }

    public function action(Request $request, string $action, Requests $requests, Checkout $checkout, Fulfillment $fulfillment, Administration $admin): array
    {
        $u = $request->user();
        abort_unless($u->status === 'active', 403);
        $d = $request->all();
        if ($limit = session('limited')) {
            abort_unless($limit['until'] >= now()->timestamp && $action === 'quote' && $limit['order'] === (int) ($d['order'] ?? 0), 403);
        }
        if ($action === 'simulate') {
            abort_unless($u->can('manage'), 403);
            $d = $request->validate(['parts' => 'required|numeric|min:1|max:10000000', 'commission' => 'required|numeric|min:0|max:100', 'reward' => 'required|numeric|min:0|max:100']);

            return Pricing::distribution((int) round($d['parts'] * 100), $d['commission'], $d['reward']);
        }
        if ($action === 'deliver') {
            abort_if(RateLimiter::tooManyAttempts('deliver:'.$u->id.':'.(int) ($d['item'] ?? 0), 5), 429);
        }

        return DB::transaction(function () use ($u, $action, $d, $requests, $checkout, $fulfillment, $admin) {
            $result = [];
            if ($action === 'create') {
                $result['id'] = $requests->create($u, $d);
            } elseif (in_array($action, ['preview', 'pay', 'approve', 'quote', 'assign', 'route', 'cancel', 'ready', 'ship', 'deliver', 'rate', 'resolve', 'ticket'])) {
                $o = DB::table('orders')->lockForUpdate()->find((int) ($d['order'] ?? 0));
                abort_unless($o, 404);
                if ($action === 'preview') {
                    return $checkout->process($u, $o, $d, true);
                }
                if ($action === 'pay') {
                    $result = $checkout->process($u, $o, $d);
                } elseif ($action === 'route' || $action === 'assign') {
                    abort_unless($u->can('operate'), 403);
                    if ($action === 'route') {
                        $requests->route($o, true, $d['supplier'] ?? null);
                    } else {
                        DB::table('orders')->where('id', $o->id)->update(['employee' => $u->id]);
                    }
                } else {
                    $i = DB::table('items')->where('order_id', $o->id)->find((int) ($d['item'] ?? 0));
                    abort_unless($i, 404);
                    if ($action === 'quote') {
                        $requests->quote($u, $o, $i, $d);
                    } elseif ($action === 'approve') {
                        $requests->approve($u, $o, $i, $d);
                    } else {
                        $fulfillment->handle($u, $o, $i, $action, $d);
                    }
                }
            } else {
                $admin->run($u, $action, $d);
            }
            activity()->causedBy($u)->withProperties(array_intersect_key($d, array_flip(['user', 'role', 'order', 'item', 'ticket', 'quote', 'supplier', 'reference', 'price', 'amount', 'status'])) + $result)->log($action);

            return $result + ['ok' => true];
        }, 3);
    }
}
