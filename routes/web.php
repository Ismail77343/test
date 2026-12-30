<?php

use App\Http\Controllers\MarketController;
use App\Http\Controllers\SheetsController;
use App\Models\User;
use App\Modules\Identity\Application\Accounts;
use App\Modules\Identity\Domain\Verification;
use App\Modules\Reports\Application\Workspace;
use App\Modules\Routing\Domain\LocationProvider;
use App\Modules\Vehicles\Domain\VinProvider;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::view('/', 'market');
Route::get('/invite/{invitation}', function (Request $r, int $invitation) {
    abort_unless(app()->environment('local', 'testing'), 403);
    $invite = DB::table('invitations')->find($invitation);
    abort_unless($invite, 404);
    $user = User::where('status', 'active')->findOrFail($invite->supplier);
    abort_unless($user->supplier(), 403);
    if ($r->user() && $r->user()->id !== $user->id) {
        abort(409, 'افتح الرابط في نافذة خاصة أو سجّل الخروج أولاً');
    }
    if (! $r->user() || session()->has('limited')) {
        session(['limited' => ['order' => $invite->order_id, 'until' => (int) $r->query('expires')]]);
    }
    Auth::login($user);
    $r->session()->regenerate();

    return redirect('/#orders/'.$invite->order_id);
})->middleware(['signed', 'throttle:10,1,invite'])->name('supplier.invite');
Route::prefix('api/v1')->middleware('throttle:180,1')->group(function () {
    Route::get('state', [MarketController::class, 'state']);
    Route::post('join', function (Request $r, Accounts $accounts) {
        $user = DB::transaction(fn () => $accounts->register($r->all()));

        return ['code' => $user->code];
    })->middleware('throttle:10,1,join');
    Route::post('track', function (Request $r) {
        return ['status' => User::where(['code' => $r->input('code'), 'phone' => $r->input('phone')])->firstOrFail()->status];
    });
    Route::post('login', function (Request $r, Accounts $accounts) {
        abort_unless(app()->environment('local', 'testing'), 403);
        if ($r->filled('demo')) {
            $u = $r->demo === 'shop2' ? User::where('email', 'shop2@demo.test')->firstOrFail() : User::where('kind', $r->demo)->where('email', 'like', '%@demo.test')->firstOrFail();
        } else {
            $phone = $r->validate(['phone' => 'required|regex:/^05[0-9]{8}$/'])['phone'];
            if (! $r->filled('otp')) {
                return app(Verification::class)->issue($phone);
            }
            abort_unless(app(Verification::class)->verify($phone, (string) $r->otp), 422, 'رمز غير صحيح أو منتهي');
            $u = User::wherePhone($phone)->first() ?? $accounts->register(['phone' => $phone, 'name' => 'عميل جديد', 'city' => 'الرياض', 'kind' => 'customer'], true);
        }
        abort_unless($u->status === 'active', 403, 'الحساب قيد المراجعة أو موقوف');
        session()->forget('limited');
        Auth::login($u);
        $r->session()->regenerate();

        return ['ok' => true];
    })->middleware('throttle:30,1,login');
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('logout', function (Request $r) {
            Auth::guard('web')->logout();
            $r->session()->invalidate();
            $r->session()->regenerateToken();

            return ['ok' => true];
        });
        Route::get('vehicle/{vin}', fn (string $vin) => app(VinProvider::class)->find($vin) ?? abort(404));
        Route::get('areas', fn (Request $r) => app(LocationProvider::class)->areas($r->query('city', '')));
        Route::post('import', [SheetsController::class, 'import']);
        Route::post('export/{ext}', [SheetsController::class, 'export'])->whereIn('ext', ['csv', 'xlsx']);
        Route::post('upload', function (Request $r) {
            abort_unless($r->user()->status === 'active', 403);
            $r->validate(['file' => 'required|image|mimes:jpg,jpeg,png,webp|max:12288']);

            return ['path' => basename($r->file('file')->store('parts', 'local'))];
        });
        Route::post('actions/{action}', [MarketController::class, 'action'])->middleware('throttle:100,1,action');
    });
});
Route::get('media/{name}', function (string $name, Request $r) {
    $u = $r->user();
    $logo = DB::table('settings')->where('key', 'logo')->value('value');
    if ($logo !== '/media/'.$name && ! DB::table('banners')->where('image', '/media/'.$name)->exists()) {
        abort_unless($u && $u->status === 'active', 403);
        $state = app(Workspace::class)->read($u);
        $visible = collect($state['visits'] ?? [])->contains('document', $name);
        foreach ($state['orders'] as $order) {
            foreach ($order->items as $i) {
                if ($i->photo === $name || collect($i->quotes)->contains('photo', $name)) {
                    $visible = true;
                }
            }
        }
        abort_unless($visible, 403);
    }

    return Storage::disk('local')->response('parts/'.$name);
})->where('name', '[a-zA-Z0-9]+\.(png|jpg|jpeg|webp)');
