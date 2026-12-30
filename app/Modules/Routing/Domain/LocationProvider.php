<?php

namespace App\Modules\Routing\Domain;

interface LocationProvider
{
    public function areas(string $city): array;

    public function distance(string $city, ?string $address, array $profile): float;
}
