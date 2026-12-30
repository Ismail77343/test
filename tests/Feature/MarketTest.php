<?php

namespace Tests\Feature;

use App\Models\User;
use App\Modules\Pricing\Domain\Pricing;
use App\Modules\Routing\Application\ExpandSearch;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

class MarketTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function person($role)
    {
        return User::where('kind', $role)->firstOrFail();
    }

    private function postAs($role, $action, $body = [])
    {
        auth()->forgetGuards();

        return $this->actingAs($this->person($role), 'web')->postJson('/api/v1/actions/'.$action, $body);
    }

    public function test_full_split_order_with_refund_and_replay(): void
    {
        $created = $this->postAs('customer', 'create', ['code' => $this->person('workshop')->code, 'make' => 'تويوتا', 'model' => 'كامري', 'year' => '2021', 'city' => 'الرياض', 'address' => 'الرياض', 'terms' => true, 'items' => [['name' => 'فلتر', 'qty' => 1, 'quality' => 'أصلي'], ['name' => 'فرامل', 'qty' => 2, 'quality' => 'بديل']]])->assertOk();
        $order = $created->json('id');
        $choices = [];
        foreach (DB::table('items')->where('order_id', $order)->get() as $k => $line) {
            $item = $line->id;
            $d = compact('order', 'item');
            $this->postAs($k ? 'warehouse' : 'shop', 'quote', $d + ['cost' => 100, 'stock' => 2, 'brand' => 'X', 'quality' => 'أصلي', 'minutes' => 30, 'warranty' => 90])->assertOk();
            $quote = DB::table('quotes')->where('item_id', $item)->value('id');
            $this->postAs('pricing', 'approve', $d + compact('quote'))->assertOk();
            $choices[$item] = $quote;
        }
        $d = compact('order', 'choices') + ['wallet' => true, 'method' => 'delivery', 'coupon' => 'WELCOME'];
        $bill = $this->postAs('customer', 'preview', $d)->assertOk()->json();
        $this->assertEquals(15000, $bill['wallet']);
        $d += ['due' => $bill['due']];
        foreach (['pending', 'failed', 'success', 'success'] as $scenario) {
            $this->postAs('customer', 'pay', $d + ['reference' => 'test-ref-'.$scenario, 'scenario' => $scenario])->assertOk()->assertJson(['status' => $scenario]);
        }
        $this->assertSame(1, DB::table('payments')->where(['order_id' => $order, 'status' => 'success'])->count());
        $this->postAs('admin', 'settings', ['reason' => 'اختبار', 'margin' => 22, 'reward' => 8])->assertOk();
        foreach (array_keys($choices) as $k => $item) {
            $role = $k ? 'warehouse' : 'shop';
            $line = DB::table('items')->find($item);
            $input = compact('item', 'order');
            $this->postAs($k ? 'shop' : 'warehouse', 'ready', $input)->assertForbidden();
            $this->postAs($role, 'ready', $input)->assertOk();
            $this->postAs($role, 'ship', $input)->assertOk();
            $this->postAs($role, 'deliver', $input + ['pin' => 'invalid'])->assertUnprocessable();
            $this->postAs($role, 'deliver', $input + ['pin' => decrypt($line->pin)])->assertOk();
            $this->postAs($role, 'deliver', $input + ['pin' => decrypt($line->pin)])->assertConflict();
        }
        $this->assertDatabaseHas('orders', ['id' => $order, 'status' => 'completed']);
        $this->postAs('customer', 'ticket', $input + ['type' => 'return', 'body' => 'تجربة'])->assertOk();
        $ticket = DB::table('tickets')->where('item_id', $item)->value('id');
        $this->postAs('finance', 'resolve', $input + compact('ticket') + ['approve' => 1])->assertOk();
        $this->postAs('finance', 'resolve', $input + compact('ticket') + ['approve' => 1])->assertConflict();
        $this->assertEquals(0, DB::table('entries')->where('item_id', $item)->whereIn('type', ['sale', 'reward', 'reversal'])->sum('amount'));
        $this->assertEquals(1, DB::table('payments')->where(['order_id' => $order, 'category' => 'refund'])->count());
    }

    public function test_scope_and_permissions(): void
    {
        $this->postAs('customer', 'settings', ['reason' => 'اختبار', 'fee' => 99])->assertForbidden();
        $this->postAs('shop', 'role', ['role' => 'finance', 'permissions' => []])->assertForbidden();
        foreach (['customer', 'shop', 'workshop'] as $role) {
            auth()->forgetGuards();
            $data = $this->actingAs($this->person($role), 'web')->getJson('/api/v1/state')->assertOk()->json();
            $this->assertArrayNotHasKey('audit', $data);
            foreach ($data['orders'] as $o) {
                foreach ($o['items'] as $i) {
                    $this->assertArrayNotHasKey('allocation', $i);
                    if ($role !== 'customer') {
                        $this->assertArrayNotHasKey('pin', $i);
                    }
                    foreach ($i['quotes'] as $q) {
                        if ($role === 'shop') {
                            $this->assertEquals($this->person('shop')->id, $q['supplier']);
                        } else {
                            $this->assertArrayNotHasKey('cost', $q);
                        }
                    }
                }
            }
        }
    }

    public function test_expiry_and_fee_credit(): void
    {
        $order = DB::table('orders')->where('status', 'offers')->value('id');
        $choices = DB::table('quotes')->whereIn('item_id', DB::table('items')->where('order_id', $order)->select('id'))->pluck('id', 'item_id')->all();
        $d = compact('order', 'choices');
        $before = $this->postAs('customer', 'preview', $d)->assertOk()->json('due');
        $this->postAs('customer', 'pay', ['order' => $order, 'category' => 'inquiry', 'reference' => 'inq-0000001', 'due' => 1000])->assertOk();
        $this->postAs('customer', 'preview', $d)->assertOk()->assertJson(['due' => $before - 1000]);
        $this->travel(26)->hours();
        $this->postAs('customer', 'preview', $d)->assertUnprocessable();
    }

    public function test_signup_and_export(): void
    {
        $this->postJson('/api/v1/join', ['phone' => '0500123456', 'kind' => 'shop', 'name' => 'متجر', 'city' => 'جدة'])->assertOk();
        $this->postAs('admin', 'account', ['user' => User::wherePhone('0500123456')->value('id'), 'status' => 'active'])->assertOk();
        foreach (['xlsx', 'csv'] as $ext) {
            $response = $this->actingAs($this->person('admin'), 'web')->postJson('/api/v1/export/'.$ext, ['rows' => [['name' => 'تجربة', 'details' => '123']]])->assertDownload('report.'.$ext);
            $path = $response->baseResponse->getFile()->getPathname();
            try {
                $upload = new UploadedFile($path, 'report.'.$ext, null, null, true);
                $this->post('/api/v1/import', ['file' => $upload, 'type' => 'part'], ['Accept' => 'application/json'])->assertOk();
                $this->assertDatabaseHas('catalog', ['type' => 'part', 'name' => 'تجربة', 'details' => '123']);
            } finally {
                if (is_file($path)) {
                    unlink($path);
                }
            }
        }
    }

    public function test_login_otp_and_dynamic_settings(): void
    {
        $phone = '0503331223';
        $otp = $this->postJson('/api/v1/login', compact('phone'))->assertOk()->json('otp');
        $this->postJson('/api/v1/login', compact('phone', 'otp'))->assertOk();
        $this->getJson('/api/v1/state')->assertJsonPath('user.kind', 'customer');
        $this->postJson('/api/v1/login', compact('phone', 'otp'))->assertUnprocessable();
        $this->postAs('admin', 'settings', ['reason' => 'اختبار', 'fee' => 8, 'headline' => 'عنوان تجريبي'])->assertOk();
        $this->postAs('admin', 'settings', ['reason' => 'اختبار', 'fee' => 250])->assertUnprocessable();
        auth()->forgetGuards();
        $this->actingAs($this->person('customer'), 'web')->getJson('/api/v1/state')->assertJsonPath('settings.headline', 'عنوان تجريبي')->assertJsonPath('settings.fee', '8');
    }

    public function test_temporary_supplier_link(): void
    {
        $invitation = DB::table('invitations')->first();
        $url = URL::temporarySignedRoute('supplier.invite', now()->addMinutes(5), ['invitation' => $invitation->id]);
        $this->get($url)->assertRedirect();
        $this->getJson('/api/v1/state')->assertJsonCount(1, 'orders')->assertJsonCount(0, 'entries')->assertJsonPath('limited', true);
        $this->postJson('/api/v1/actions/profile', ['name' => 'wrong'])->assertForbidden();
        $this->travel(6)->minutes();
        $this->getJson('/api/v1/state')->assertForbidden();
    }

    public function test_permissions_and_settlements(): void
    {
        $this->postAs('admin', 'role', ['role' => 'operations', 'permissions' => ['operate', 'price']])->assertOk();
        $this->assertTrue($this->person('operations')->can('price'));
        $user = $this->person('workshop')->id;
        $d = ['user' => $user, 'amount' => 1, 'reference' => 'sample-111'];
        $this->postAs('finance', 'settle', $d)->assertOk();
        $this->postAs('finance', 'settle', $d)->assertUnprocessable();
        $this->postAs('finance', 'settle', ['user' => $user, 'amount' => 10000, 'reference' => 'sample-222'])->assertUnprocessable();
    }

    public function test_clean_domain(): void
    {
        foreach (glob(app_path('Modules/*/Domain/*.php')) as $file) {
            $this->assertDoesNotMatchRegularExpression('/Illuminate|Filament|Infrastructure|Eloquent/', file_get_contents($file));
        }
    }

    public function test_expansion_adds_only_new_invites(): void
    {
        $id = DB::table('orders')->where('status', 'search')->value('id');
        $count = fn () => DB::table('invitations')->where('order_id', $id)->count();
        $before = $count();
        $this->travel(16)->minutes();
        $expand = app(ExpandSearch::class);
        $expand();
        $after = $count();
        $this->assertGreaterThan($before, $after);
        $expand();
        $this->assertSame($after, $count());
    }

    public function test_portal_rules_and_vin_consent(): void
    {
        $d = ['make' => 'تويوتا', 'model' => 'كامري', 'year' => 2024, 'city' => 'الرياض', 'vin' => 'DEMO123456', 'terms' => true, 'items' => [['name' => 'فلتر', 'quality' => 'أصلي', 'position' => 'يمين', 'qty' => 1]]];
        $order = $this->postAs('workshop', 'create', $d + ['intent' => 'inquiry', 'due' => 1000])->assertOk()->json('id');
        $this->assertDatabaseHas('orders', ['id' => $order, 'customer' => $this->person('workshop')->id, 'source' => 'workshop', 'credit' => 1000]);
        $this->assertDatabaseHas('items', ['order_id' => $order, 'position' => 'يمين']);
        $other = $this->postAs('customer', 'create', $d + ['share_vin' => true, 'code' => $this->person('workshop')->code])->assertOk()->json('id');
        $this->assertDatabaseHas('orders', ['id' => $other, 'source' => 'referral']);
        auth()->forgetGuards();
        $orders = collect($this->actingAs($this->person('shop'), 'web')->getJson('/api/v1/state')->assertOk()->json('orders'))->keyBy('id');
        $this->assertArrayNotHasKey('vin', $orders[$order]);
        $this->assertSame($d['vin'], $orders[$other]['vin']);
        $this->postAs('workshop', 'preview', ['order' => $other])->assertForbidden();
        $this->postAs('admin', 'simulate', ['commission' => 6, 'reward' => 2, 'parts' => 1000])->assertOk()->assertExactJson(['direct' => 6000, 'income' => 4000, 'supplier' => 94000, 'reward' => 2000]);
        $this->postAs('admin', 'settings', ['commission' => 14])->assertUnprocessable();
        $this->postAs('admin', 'settings', ['reason' => 'تغيير', 'commission' => 14])->assertOk();
        $item = DB::table('items')->where('order_id', $order)->value('id');
        $this->postAs('shop', 'quote', compact('order', 'item') + ['cost' => 1000, 'stock' => 1, 'brand' => 'A', 'quality' => 'أصلي', 'minutes' => 1, 'warranty' => 90])->assertOk();
        $quote = DB::table('quotes')->where('item_id', $item)->value('id');
        $this->postAs('pricing', 'approve', compact('order', 'item', 'quote'))->assertOk();
        $pay = ['order' => $order, 'choices' => [$item => $quote]];
        $this->postAs('workshop', 'preview', $pay)->assertOk()->assertJson(['parts' => 100000, 'fees' => 0, 'discount' => 1000, 'due' => 99000]);
        $this->postAs('workshop', 'pay', $pay + ['due' => 99000, 'reference' => 'demo-workshop-example'])->assertOk();
        $a = json_decode(DB::table('items')->find($item)->allocation);
        $this->assertEquals(94000, $a->supplier);
        $this->assertEquals(2000, $a->reward);
        $this->postAs('admin', 'settings', ['payments' => 0, 'sharing' => 0])->assertOk();
        $this->postAs('customer', 'create', $d + ['intent' => 'inquiry', 'due' => 1000])->assertUnprocessable();
        $this->postAs('customer', 'create', $d + ['code' => $this->person('workshop')->code])->assertUnprocessable();
    }

    public function test_withdrawal_and_exchange_are_not_duplicated(): void
    {
        $this->postAs('workshop', 'withdraw', ['amount' => 1])->assertOk();
        $id = DB::table('withdrawals')->value('id');
        $this->postAs('finance', 'payout', ['id' => $id, 'status' => 'paid', 'reference' => 'QA-BANK-100'])->assertOk();
        $this->postAs('finance', 'payout', ['id' => $id, 'status' => 'paid', 'reference' => 'QA-BANK-101'])->assertConflict();
        $i = DB::table('items')->where('status', 'delivered')->first();
        $scope = ['item' => $i->id, 'order' => $i->order_id];
        $before = DB::table('entries')->where('item_id', $i->id)->count();
        $this->postAs('customer', 'ticket', $scope + ['type' => 'exchange', 'body' => 'استبدال'])->assertOk();
        $ticket = DB::table('tickets')->where('item_id', $i->id)->value('id');
        $this->postAs('operations', 'resolve', $scope + ['ticket' => $ticket, 'approve' => true])->assertOk();
        $this->postAs('shop', 'ready', $scope)->assertOk();
        $this->postAs('shop', 'deliver', $scope + ['pin' => decrypt(DB::table('items')->find($i->id)->pin)])->assertOk();
        $this->assertEquals($before, DB::table('entries')->where('item_id', $i->id)->count());
    }

    public function test_branches_and_role_banners(): void
    {
        $banner = ['role' => 'workshop', 'title' => 'مرحبا', 'description' => 'نص', 'image' => '/parts.webp', 'button' => 'اطلب', 'target' => 'new', 'active' => 1];
        $this->postAs('shop', 'banner', $banner)->assertForbidden();
        $this->postAs('admin', 'banner', $banner)->assertOk();
        $this->postAs('admin', 'banner', array_replace($banner, ['image' => '../file']))->assertUnprocessable();
        $data = ['name' => 'فرع', 'city' => 'الرياض', 'address' => 'الملقا', 'active' => 1, 'primary' => 1];
        $this->postAs('shop', 'branch', $data)->assertOk();
        $this->postAs('warehouse', 'branch', $data + ['id' => DB::table('branches')->value('id')])->assertNotFound();
        $this->assertDatabaseHas('branches', ['primary' => 1, 'user_id' => $this->person('shop')->id]);
    }

    public function test_rounding(): void
    {
        $this->assertEquals(101, array_sum(Pricing::split([1, 1, 1], 101)));
    }
}
