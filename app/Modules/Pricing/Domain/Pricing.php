<?php

namespace App\Modules\Pricing\Domain;

final class Pricing
{
    public static function percent(int $amount, float $rate): int
    {
        return (int) round($amount * $rate / 100);
    }

    public static function price(int $cost, array $r): int
    {
        return $cost + self::percent($cost, $r['margin']);
    }

    public static function distribution(int $parts, float $commission, float $reward): array
    {
        $cut = self::percent($parts, $commission);
        $incentive = self::percent($parts, $reward);

        return ['supplier' => $parts - $cut, 'reward' => $incentive, 'income' => $cut - $incentive, 'direct' => $cut];
    }

    public static function bill(array $values, array $r, bool $delivery, int $credit, bool $coupon): array
    {
        $parts = array_sum($values);
        $fees = (int) round($r['fixed'] * 100) + self::percent($parts, $r['fee']);
        $shipping = $delivery ? (int) round($r['shipping'] * 100) : 0;
        $discount = $coupon ? self::percent($parts, $r['discount']) : 0;
        $discount += min(! empty($r['legacy']) ? $fees : $parts + $fees - $discount, $credit);
        $tax = self::percent($parts + $fees + $shipping - $discount, $r['tax']);
        $total = $parts + $fees + $shipping + $tax - $discount;

        return compact('parts', 'fees', 'shipping', 'discount', 'tax', 'total');
    }

    // Distribute all halalas, including rounding remainders, exactly once.
    public static function split(array $values, int $total): array
    {
        $sum = array_sum($values);
        $result = [];
        $running = $assigned = 0;
        foreach ($values as $id => $v) {
            $running += $v;
            $next = (int) round($running / $sum * $total);
            $result[$id] = $next - $assigned;
            $assigned = $next;
        }

        return $result;
    }
}
