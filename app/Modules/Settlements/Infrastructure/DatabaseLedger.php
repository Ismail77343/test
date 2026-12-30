<?php

namespace App\Modules\Settlements\Infrastructure;

use App\Modules\Settlements\Domain\Ledger;
use Illuminate\Support\Facades\DB;

final class DatabaseLedger implements Ledger
{
    public function balance(int $user): int
    {
        return (int) DB::table('entries')->where('user_id', $user)->sum('amount');
    }

    public function record(int $user, ?int $item, string $type, int $amount, string $reference): void
    {
        DB::table('entries')->insert(['user_id' => $user, 'item_id' => $item, 'type' => $type, 'amount' => $amount, 'reference' => $reference, 'created_at' => now()]);
    }
}
