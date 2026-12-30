<?php

namespace App\Modules\Notifications\Application;

use App\Modules\Notifications\Infrastructure\SendNotification;
use App\Modules\Settings\Application\Configuration;

final class Outbox
{
    public static function send($user, $order, string $text): void
    {
        if (! $user) {
            return;
        }
        $r = Configuration::read();
        $body = mb_substr(strtr($r['template'], ['{id}' => $order, '{message}' => $text]), 0, 550);
        foreach ($r['messages'] ? ['inbox', 'whatsapp', 'mail'] : ['inbox'] as $channel) {
            SendNotification::dispatch($user, $order, $body, $channel)->afterCommit();
        }
    }
}
