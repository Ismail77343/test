<?php

namespace App\Modules\Payments\Domain;

interface Gateway
{
    public function charge(int $amount, string $reference, string $scenario): string;
}
