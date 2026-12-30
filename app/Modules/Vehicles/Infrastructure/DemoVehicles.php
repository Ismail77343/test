<?php

namespace App\Modules\Vehicles\Infrastructure;

use App\Modules\Vehicles\Domain\VinProvider;

final class DemoVehicles implements VinProvider
{
    public function find(string $vin): ?array
    {
        return match (strtoupper($vin)) {
            'DEMO0000000000001' => ['make' => 'تويوتا', 'model' => 'كامري', 'year' => '2020'],
            'DEMO0000000000002' => ['make' => 'نيسان', 'model' => 'باترول', 'year' => '2023'],
            default => null
        };
    }
}
