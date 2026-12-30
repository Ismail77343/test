<?php

namespace App\Providers\Filament;

use App\Modules\Settings\Application\Configuration;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Navigation\NavigationItem;
use Filament\Pages\Dashboard;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Support\Colors\Color;
use Filament\View\PanelsRenderHook;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\HtmlString;
use Illuminate\View\Middleware\ShareErrorsFromSession;

class AdminPanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $panel
            ->default()
            ->id('admin')
            ->path('admin')
            ->login()->brandName(fn () => Configuration::read()['name'].' | إدارة المنصة')
            ->renderHook(PanelsRenderHook::AUTH_LOGIN_FORM_BEFORE, fn () => app()->environment('local') ? new HtmlString('<a style="display:block;text-align:center;color:#087458;font-weight:bold" href="/#roles">الدخول التجريبي من صفحة الأدوار ← اختر مدير المنصة</a>') : '')
            ->navigationItems(collect(['dashboard' => 'مركز التحكم', 'orders' => 'الطلبات والتسعير', 'people' => 'الشركاء والموظفون', 'catalog' => 'السيارات والقطع', 'money' => 'المالية والتسويات', 'reports' => 'التقارير', 'settings' => 'المحتوى وقواعد العمل', 'roles' => 'الصلاحيات', 'audit' => 'سجل التدقيق'])->map(fn ($title, $key) => NavigationItem::make($title)->url('/#'.$key))->values()->all())
            ->colors([
                'primary' => Color::Emerald,
            ])
            ->discoverResources(in: app_path('Filament/Resources'), for: 'App\Filament\Resources')
            ->discoverPages(in: app_path('Filament/Pages'), for: 'App\Filament\Pages')
            ->pages([
                Dashboard::class,
            ])
            ->discoverWidgets(in: app_path('Filament/Widgets'), for: 'App\Filament\Widgets')
            ->widgets([

            ])
            ->middleware([
                DisableBladeIconComponents::class,
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                ShareErrorsFromSession::class,
                VerifyCsrfToken::class,
                AuthenticateSession::class,
                SubstituteBindings::class,
                DispatchServingFilamentEvent::class,
            ])
            ->authMiddleware([
                Authenticate::class,
            ]);
    }
}
