<?php

namespace App\Modules\Payments\Infrastructure;

use App\Modules\Payments\Domain\Gateway;

final class Simulator implements Gateway
{
    public function charge(int $amount, string $reference, string $scenario): string
    {
        abort_unless(app()->environment('local', 'testing'), 503, 'الدفع التجريبي معطل');
        abort_unless(in_array($scenario, ['success', 'failed', 'pending']), 422);

        return $scenario;
    }
}
