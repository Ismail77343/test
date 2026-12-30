<?php

namespace App\Filament\Widgets;

use Filament\Widgets\StatsOverviewWidget;
use Filament\Widgets\StatsOverviewWidget\Stat;
use Illuminate\Support\Facades\DB;

class MarketStats extends StatsOverviewWidget
{
    protected static ?bool $isLazyLoaded = false;

    protected function getStats(): array
    {
        return [
            Stat::make('الطلبات', DB::table('orders')->count())->url('/#orders')->description('فتح مركز العمليات'),
            Stat::make('عروض بانتظار الاعتماد', DB::table('quotes')->where('approved', 0)->count())->url('/#orders'),
            Stat::make('المدفوعات بعد الاسترداد', number_format(DB::table('payments')->where('status', 'success')->sum('amount') / 100, 2).' ر.س')->url('/#money'),
            Stat::make('طلبات الانضمام', DB::table('users')->where('status', 'pending')->count())->url('/#people'),
            Stat::make('قواعد التشغيل', 'الإعدادات')->url('/#settings'),
            Stat::make('التحليلات', 'التقارير')->url('/#reports')];
    }
}
