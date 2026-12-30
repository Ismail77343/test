<?php

namespace App\Modules\Routing\Application;

use App\Modules\Requests\Application\Requests;
use App\Modules\Settings\Application\Configuration;
use Illuminate\Support\Facades\DB;

class ExpandSearch
{
    public function __invoke(): void
    {
        $minutes = (int) Configuration::read()['expand'];
        DB::table('orders')->whereNull('expanded_at')->whereIn('status', ['search', 'offers'])->where('created_at', '<=', now()->subMinutes($minutes))->eachById(function ($o) {
            if (DB::table('items')->where('order_id', $o->id)->where('status', 'search')->whereNotIn('id', DB::table('quotes')->where('approved', 1)->where('expires_at', '>', now())->select('item_id'))->exists()) {
                app(Requests::class)->route($o, true);
            }
        });
    }
}
