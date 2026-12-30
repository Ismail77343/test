<?php

namespace App\Modules\Notifications\Domain;

interface Channel
{
    public function deliver(int $recipient, int $order, string $message, string $channel): void;
}
