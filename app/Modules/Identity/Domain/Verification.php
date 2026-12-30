<?php

namespace App\Modules\Identity\Domain;

interface Verification
{
    public function issue(string $phone): array;

    public function verify(string $phone, string $pin): bool;
}
