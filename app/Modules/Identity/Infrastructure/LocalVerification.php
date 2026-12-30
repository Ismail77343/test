<?php

namespace App\Modules\Identity\Infrastructure;

use App\Modules\Identity\Domain\Verification;

class LocalVerification implements Verification
{
    public function issue(string $phone): array
    {
        abort_unless(app()->environment('local', 'testing'), 403);
        $pin = (string) random_int(100000, 999999);
        session(['otp' => [$phone, $pin, time() + 300]]);

        return ['otp' => $pin];
    }

    public function verify(string $phone, string $pin): bool
    {
        [$number,$code,$until] = session()->pull('otp', [null, null, 0]);

        return $until >= time() && $number === $phone && hash_equals($code, $pin);
    }
}
