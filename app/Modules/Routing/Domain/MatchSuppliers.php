<?php

namespace App\Modules\Routing\Domain;

final class MatchSuppliers
{
    public static function rank(array $suppliers, string $city, string $make, array $rules, bool $wide): array
    {
        $matches = [];
        foreach ($suppliers as $s) {
            $p = $s['profile'] ?? [];
            if (! empty($p['brands']) && ! in_array($make, array_map('trim', explode(',', $p['brands'])))) {
                continue;
            }
            if (! $wide && ($s['city'] !== $city || ($p['km'] ?? 0) > $rules['radius'] || ! ($p['open'] ?? true))) {
                continue;
            }
            $matches[$s['id']] = match ($rules['priority']) {
                'rating' => -($p['rating'] ?? 0),'speed' => $p['speed'] ?? 60,default => $p['km'] ?? 0
            };
        }
        asort($matches);

        return $wide ? array_keys($matches) : array_slice(array_keys($matches), 0, (int) $rules['limit']);
    }
}
