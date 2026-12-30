<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('phone')->unique();
            $t->string('kind')->index();
            $t->string('code')->unique();
            $t->string('status')->default('active');
            $t->string('city')->default('الرياض');
            $t->text('profile')->nullable();
            $t->text('iban')->nullable();
        });
        Schema::create('settings', function (Blueprint $t) {
            $t->string('key')->primary();
            $t->text('value');
            $t->timestamps();
        });
        Schema::create('catalog', function (Blueprint $t) {
            $t->id();
            $t->string('type', 40);
            $t->string('name', 120);
            $t->string('details')->default('');
            $t->boolean('active')->default(true);
            $t->unique(['type', 'name']);
            $t->timestamps();
        });
        Schema::create('orders', function (Blueprint $t) {
            $t->id();
            $t->foreignId('customer')->constrained('users');
            $t->foreignId('workshop')->nullable()->constrained('users');
            $t->foreignId('employee')->nullable()->constrained('users');
            foreach (['make', 'model', 'year', 'vin', 'city', 'address', 'note'] as $k) {
                $t->string($k)->default('');
            }
            $t->string('status')->default('search')->index();
            $t->string('method')->nullable();
            $t->json('bill')->nullable();
            $t->json('rules')->nullable();
            $t->unsignedBigInteger('credit')->default(0);
            $t->timestamp('expanded_at')->nullable();
            $t->timestamps();
        });
        Schema::create('items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->constrained();
            $t->string('name');
            $t->string('oem')->nullable();
            $t->integer('qty');
            $t->string('quality');
            $t->string('photo')->nullable();
            $t->string('status')->default('search');
            $t->unsignedBigInteger('chosen')->nullable();
            $t->string('pin')->nullable();
            $t->integer('rating')->nullable();
            $t->json('allocation')->nullable();
            $t->timestamps();
        });
        Schema::create('invitations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->constrained();
            $t->foreignId('supplier')->constrained('users');
            $t->unique(['order_id', 'supplier']);
            $t->timestamps();
        });
        Schema::create('quotes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('item_id')->constrained();
            $t->foreignId('supplier')->constrained('users');
            foreach (['price', 'cost', 'stock', 'minutes', 'warranty'] as $k) {
                $t->unsignedInteger($k);
            }
            $t->string('brand');
            $t->string('quality');
            $t->string('photo')->nullable();
            $t->boolean('approved')->default(false);
            $t->dateTime('expires_at');
            $t->timestamps();
        });
        Schema::create('payments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('order_id')->constrained();
            $t->string('reference')->unique();
            $t->string('category');
            $t->bigInteger('amount');
            $t->string('status');
            $t->timestamps();
        });
        Schema::create('entries', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->foreignId('item_id')->nullable()->constrained();
            $t->string('reference')->unique();
            $t->string('type');
            $t->bigInteger('amount');
            $t->timestamps();
        });
        Schema::create('tickets', function (Blueprint $t) {
            $t->id();
            $t->foreignId('item_id')->constrained();
            $t->foreignId('author')->constrained('users');
            $t->string('type');
            $t->string('body');
            $t->string('status')->default('open');
            $t->string('response')->nullable();
            $t->timestamps();
        });
        Schema::create('notices', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->foreignId('order_id')->nullable()->constrained();
            $t->string('body', 600);
            $t->string('channel');
            $t->timestamps();
        });
        Schema::create('visits', function (Blueprint $t) {
            $t->id();
            $t->foreignId('agent')->constrained('users');
            $t->foreignId('partner')->constrained('users');
            $t->string('note');
            $t->string('location');
            $t->string('document')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['visits', 'notices', 'tickets', 'entries', 'payments', 'quotes', 'invitations', 'items', 'orders', 'catalog', 'settings'] as $name) {
            Schema::dropIfExists($name);
        }
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn(['phone', 'kind', 'code', 'status', 'city', 'profile', 'iban']));
    }
};
