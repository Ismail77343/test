<?php

namespace App\Modules\Notifications\Infrastructure;

use App\Modules\Notifications\Domain\Channel;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

class SendNotification implements ShouldQueue
{
    use Queueable;

    public function __construct(private int $user, private int $order, private string $body, private string $channel) {}

    public function handle(Channel $transport): void
    {
        $transport->deliver($this->user, $this->order, $this->body, $this->channel);
    }
}
