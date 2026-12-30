<?php

namespace App\Modules\Settlements\Domain;

interface Ledger
{
    public function balance(int $user): int;

    public function record(int $user, ?int $item, string $type, int $amount, string $reference): void;
}
