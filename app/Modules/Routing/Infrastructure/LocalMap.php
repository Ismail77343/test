<?php

namespace App\Modules\Routing\Infrastructure;

use App\Modules\Routing\Domain\LocationProvider;

class LocalMap implements LocationProvider
{
    public function areas(string $city): array
    {
        return match ($city) {
            'الرياض' => ['الصناعية القديمة', 'الملقا', 'الياسمين', 'النسيم'],
            'جدة' => ['الصفا', 'الروضة', 'الفيصلية'],
            'الدمام' => ['الشاطئ', 'الفيصلية', 'الخالدية'],
            default => ['وسط المدينة', 'الصناعية']
        };
    }

    public function distance(string $city, ?string $address, array $profile): float
    {
        $km = (float) ($profile['km'] ?? 1);
        foreach ($this->areas($city) as $i => $area) {
            if (str_contains((string) $address, $area)) {
                return round(abs($km - $i * 4) + 0.5, 1);
            }
        }

        return $km;
    }
}
