<?php

namespace App\Modules\Orders\Domain;

final class ItemWorkflow
{
    public static function next(string $action, string $state, string $method): ?string
    {
        return match ([$action, $state, $method]) {
            ['ready', 'paid', 'pickup'],['ready', 'paid', 'delivery'] => 'ready',
            ['ship', 'ready', 'delivery'] => 'shipping',
            ['deliver', 'ready', 'pickup'],['deliver', 'shipping', 'delivery'] => 'delivered',
            default => null
        };
    }

    public static function aggregate(array $states, string $current): string
    {
        if (array_diff($states, ['delivered', 'cancelled', 'refunded'])) {
            return $current;
        }
        if (in_array('delivered', $states, true)) {
            return 'completed';
        }

        return in_array('refunded', $states, true) ? 'refunded' : 'cancelled';
    }
}
