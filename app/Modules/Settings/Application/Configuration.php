<?php

namespace App\Modules\Settings\Application;

use Illuminate\Support\Facades\DB;

final class Configuration
{
    const DEFAULTS = [
        'name' => 'لاتدوّر', 'logo' => '', 'color' => '#f45c18', 'font' => 'Tajawal', 'sound' => 1, 'sharing' => 1, 'sla' => 5, 'headline' => 'قطعتك أقرب مما تتوقع', 'intro' => 'اطلب قطع سيارتك وقارن عروض الموردين في مكان واحد.',
        'terms' => 'راجع تفاصيل القطع والضمان قبل إتمام الشراء.', 'faq' => 'كيف أستلم القطع؟ اختر الاستلام أو التوصيل وأبرز الرمز عند الاستلام.',
        'contact' => 'support@example.test', 'privacy' => 'تُستخدم بياناتك لمعالجة طلباتك.', 'refund' => 'طلب استرجاع القطعة يخضع لمراجعة فريق العمليات.',
        'fixed' => 0, 'fee' => 0, 'inquiry' => 10, 'shipping' => 25, 'tax' => 0, 'margin' => 0, 'commission' => 6, 'reward' => 2, 'bonus' => 2, 'threshold' => 5000,
        'coupon' => 'WELCOME', 'discount' => 5, 'hours' => 24, 'limit' => 4, 'expand' => 15, 'radius' => 30, 'priority' => 'distance',
        'payments' => 1, 'delivery' => 1, 'messages' => 1, 'wallet' => 1, 'template' => 'طلب رقم {id} • {message}', 'returnDays' => 14,
    ];

    public static function read(): array
    {
        return array_replace(self::DEFAULTS, DB::table('settings')->pluck('value', 'key')->all());
    }

    public static function save(array $data): void
    {
        foreach (self::DEFAULTS as $k => $default) {
            if (! array_key_exists($k, $data)) {
                continue;
            }
            $v = $data[$k] ?? '';
            if (is_int($default)) {
                $max = in_array($k, ['fee', 'tax', 'commission', 'reward', 'bonus', 'discount', 'margin']) ? 100 : 100000;
                if (in_array($k, ['payments', 'delivery', 'wallet', 'messages', 'sound', 'sharing'])) {
                    $max = 1;
                }
                abort_unless(is_numeric($v) && $v >= (in_array($k, ['hours', 'limit', 'expand']) ? 1 : 0) && $v <= $max && floor($v) == $v, 422, "قيمة غير صالحة $k");
            } else {
                abort_unless(is_string($v) && mb_strlen($v) <= 500, 422);
            }
            if ($k === 'font') {
                abort_unless(in_array($v, ['Tajawal', 'IBM Plex Sans Arabic']), 422);
            }
            if ($k === 'priority') {
                abort_unless(in_array($v, ['distance', 'speed', 'rating']), 422);
            }
            if ($k === 'color') {
                abort_unless(preg_match('/^#[a-f0-9]{6}$/i', $v), 422);
            }
            if ($k === 'logo' && $v) {
                abort_unless(str_starts_with($v, '/media/') || preg_match('~^https://~', $v), 422);
            }
            DB::table('settings')->updateOrInsert(['key' => $k], ['value' => $v, 'updated_at' => now()]);
        }
    }
}
