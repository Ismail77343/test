<?php

use App\Modules\Routing\Application\ExpandSearch;
use Illuminate\Support\Facades\Schedule;

Schedule::call(app(ExpandSearch::class))->everyMinute();
