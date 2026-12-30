<?php

namespace App\Modules\Vehicles\Domain;

interface VinProvider
{
    public function find(string $vin): ?array;
}
