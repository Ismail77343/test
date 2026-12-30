<?php

namespace Database\Seeders;

use App\Models\User;
use App\Modules\Orders\Application\Fulfillment;
use App\Modules\Payments\Application\Checkout;
use App\Modules\Requests\Application\Requests;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local', 'testing') || User::exists()) {
            return;
        }
        DB::transaction(function () {
            $permissions = ['operate', 'price', 'finance', 'field', 'manage'];
            foreach ($permissions as $p) {
                Permission::findOrCreate($p, 'web');
            }
            $names = ['customer' => 'سلمان العتيبي', 'workshop' => 'ورشة الإتقان', 'shop' => 'محل المسار السريع', 'warehouse' => 'مستودع النخبة', 'individual' => 'عبدالله السبيعي', 'wholesale' => 'الجملة للسيارات', 'salvage' => 'تشليح الشرق', 'pricing' => 'مكتب التسعير', 'operations' => 'مركز العمليات', 'field' => 'تطوير الأعمال', 'finance' => 'الإدارة المالية', 'admin' => 'مدير المنصة'];
            $n = 0;
            foreach ($names as $kind => $name) {
                Role::findOrCreate($kind, 'web')->syncPermissions(match ($kind) {
                    'admin' => $permissions,'pricing' => ['price'],'operations' => ['operate'],'finance' => ['finance'],'field' => ['field'],default => []
                });
                $n++;
                $person = User::create(['name' => $name, 'email' => $kind.'@demo.test', 'phone' => '05000000'.str_pad($n, 2, '0', STR_PAD_LEFT), 'code' => 'LDW'.(1010 + $n), 'kind' => $kind, 'password' => Str::random(36), 'profile' => ['km' => $n - 1, 'address' => 'الرياض، الصناعية القديمة', 'speed' => $n, 'rating' => 5, 'open' => true]]);
                $person->assignRole($kind);
                $users[$kind] = $person;
            }
            $this->call(SecondShopSeeder::class);
            foreach (['vehicle' => ['تويوتا' => 'كامري، كورولا، يارس، هايلكس', 'نيسان' => 'باترول، صني، ألتيما', 'هيونداي' => 'سوناتا، إلنترا، أكسنت', 'كيا' => 'سبورتاج، سيراتو', 'فورد' => 'توروس، إكسبلورر'], 'city' => ['الرياض' => '', 'جدة' => '', 'الدمام' => '', 'مكة' => ''], 'part' => ['فحمات فرامل أمامية' => '04465-33471', 'فلتر زيت' => '90915-YZZE1', 'شمعة أمامية' => '', 'مساعد خلفي' => ''], 'category' => ['المحرك' => '', 'المكابح' => '', 'الكهرباء' => '']] as $type => $list) {
                foreach ($list as $name => $details) {
                    DB::table('catalog')->insert(compact('name', 'type', 'details'));
                }
            }
            $u = $users['customer'];
            $shop = $users['shop'];
            $w = $users['workshop'];
            $p = $users['pricing'];
            DB::table('entries')->insert(['user_id' => $u->id, 'reference' => 'demo-01', 'amount' => 15000, 'type' => 'credit', 'created_at' => now()]);
            $service = app(Requests::class);
            foreach (['completed', 'ready', 'offers', 'search'] as $l => $stage) {
                $id = $service->create($u, ['code' => $w->code, 'terms' => true, 'make' => $l === 3 ? 'نيسان' : 'تويوتا', 'model' => $l === 3 ? 'باترول' : 'كامري', 'year' => 2020 + $l, 'city' => 'الرياض', 'address' => 'الصناعية القديمة، الرياض', 'items' => [['name' => 'فحمات فرامل أمامية', 'quality' => 'أصلي', 'qty' => 1, 'oem' => '04465-33471'], ['name' => 'فلتر زيت', 'quality' => 'بديل', 'qty' => 2]]]);
                if ($stage === 'search') {
                    continue;
                }
                $o = DB::table('orders')->find($id);
                $choices = [];
                foreach (DB::table('items')->where('order_id', $id)->get() as $k => $i) {
                    foreach ([$shop, $users['warehouse'], $users['individual']] as $j => $s) {
                        $qid = $service->quote($s, $o, $i, ['cost' => ($k ? 40 : 140) + $j * 15 + $l, 'stock' => 5, 'warranty' => 90 + $j * 30, 'brand' => $j === 1 ? 'تويوتا' : 'دينسو', 'minutes' => 30 + 10 * $j, 'quality' => $j === 1 ? 'أصلي' : 'بديل']);
                        $service->approve($p, $o, $i, ['quote' => $qid]);
                        if ($j === $k) {
                            $choices[$i->id] = $qid;
                        }
                    }
                }
                if ($stage === 'offers') {
                    continue;
                }
                $checkout = app(Checkout::class);
                $data = ['choices' => $choices, 'reference' => 'demo-buy-'.$id];
                $checkout->process($u, $o, $data + ['due' => $checkout->process($u, $o, $data, true)['due']]);
                $o = DB::table('orders')->find($id);
                foreach (DB::table('items')->where('order_id', $id)->get() as $k => $i) {
                    $s = $k ? $users['warehouse'] : $shop;
                    $f = app(Fulfillment::class);
                    $f->handle($s, $o, $i, 'ready', []);
                    if ($stage === 'completed') {
                        $f->handle($s, $o, DB::table('items')->find($i->id), 'deliver', ['pin' => decrypt($i->pin)]);
                    }
                }
            }
        });
    }
}
