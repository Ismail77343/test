<?php

namespace App\Providers;

use App\Modules\Identity\Domain\Verification;
use App\Modules\Identity\Infrastructure\LocalVerification;
use App\Modules\Notifications\Domain\Channel;
use App\Modules\Notifications\Infrastructure\LocalChannel;
use App\Modules\Payments\Domain\Gateway;
use App\Modules\Payments\Infrastructure\Simulator;
use App\Modules\Routing\Domain\LocationProvider;
use App\Modules\Routing\Infrastructure\LocalMap;
use App\Modules\Settlements\Domain\Ledger;
use App\Modules\Settlements\Infrastructure\DatabaseLedger;
use App\Modules\Vehicles\Domain\VinProvider;
use App\Modules\Vehicles\Infrastructure\DemoVehicles;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public $bindings = [Gateway::class => Simulator::class,
        Ledger::class => DatabaseLedger::class,
        Channel::class => LocalChannel::class,
        LocationProvider::class => LocalMap::class,
        VinProvider::class => DemoVehicles::class,
        Verification::class => LocalVerification::class];

    public function boot(): void {}
}
