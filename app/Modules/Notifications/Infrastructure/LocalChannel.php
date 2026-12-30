<?php

namespace App\Modules\Notifications\Infrastructure;

use App\Modules\Notifications\Domain\Channel;
use Illuminate\Support\Facades\DB;

class LocalChannel implements Channel
{
    public function deliver(int $recipient, int $order, string $message, string $channel): void
    {
        DB::table('notices')->insert(['user_id' => $recipient, 'order_id' => $order, 'body' => $message, 'channel' => $channel, 'created_at' => now()]);
    }
}
