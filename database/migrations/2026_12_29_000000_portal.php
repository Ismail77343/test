<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $t) {
            $t->string('source')->default('direct');
            $t->string('intent')->default('purchase');
            $t->boolean('share_vin')->default(false);
            $t->string('trim')->nullable();
            $t->string('engine')->nullable();
        });
        Schema::table('items', fn (Blueprint $t) => $t->string('position')->nullable());
        DB::table('orders')->whereNotNull('workshop')->update(['source' => 'referral']);
        $previous = array_replace(['commission' => 3, 'fee' => 5, 'fixed' => 15, 'margin' => 12, 'inquiry' => 10, 'reward' => 2, 'threshold' => 5000, 'bonus' => 3, 'shipping' => 25, 'tax' => 0, 'discount' => 5, 'coupon' => 'WELCOME', 'returnDays' => 14], DB::table('settings')->pluck('value', 'key')->all());
        DB::table('orders')->whereNull('rules')->update(['rules' => json_encode($previous + ['legacy' => true])]);
        Schema::create('branches', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->string('name');
            $t->string('city');
            $t->string('address');
            $t->boolean('active')->default(true);
            $t->boolean('primary')->default(false);
            $t->timestamps();
        });
        Schema::create('withdrawals', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->unsignedBigInteger('amount');
            $t->string('status')->default('pending');
            $t->string('reference')->nullable()->unique();
            $t->timestamps();
        });
        Schema::create('banners', function (Blueprint $t) {
            $t->id();
            $t->string('role')->unique();
            $t->string('title');
            $t->string('description');
            $t->string('image');
            $t->string('button');
            $t->string('target');
            $t->boolean('active');
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['withdrawals', 'branches', 'banners'] as $table) {
            Schema::dropIfExists($table);
        }
        Schema::table('orders', fn (Blueprint $t) => $t->dropColumn(['source', 'intent', 'share_vin', 'trim', 'engine']));
        Schema::table('items', fn (Blueprint $t) => $t->dropColumn('position'));
    }
};
