<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Customers and orders. Statuses/methods are short VARCHARs (not MySQL ENUMs)
 * so adding a status never needs a table rebuild. Valid values: App\Support\OrderStatus.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->increments('id');
            $table->string('name', 120);
            $table->string('phone', 20)->unique('users_phone_uq');
            $table->string('email', 190)->nullable();
            $table->string('password_hash', 100);
            $table->string('role', 16)->default('CUSTOMER'); // CUSTOMER | ADMIN
            $table->rememberToken();
            $table->dateTime('created_at')->useCurrent();
        });

        Schema::create('orders', function (Blueprint $table) {
            $table->increments('id');
            $table->string('order_no', 24)->unique('orders_order_no_uq');
            $table->unsignedInteger('user_id');
            $table->string('status', 20)->default('PENDING_PAYMENT');
            $table->string('shipping_method', 8)->default('AIR'); // AIR | SEA
            $table->integer('ship_rate_per_kg'); // snapshot at order time
            $table->decimal('cny_rate', 8, 3); // snapshot
            $table->decimal('markup_percent', 5, 2); // snapshot

            $table->string('customer_name', 120);
            $table->string('phone', 20);
            $table->string('district', 60);
            $table->string('address', 500);
            $table->string('note', 500)->nullable();

            $table->integer('product_total'); // BDT
            $table->integer('advance_amount'); // BDT to pay at checkout
            $table->integer('paid_amount')->default(0); // sum of verified payments
            $table->integer('china_local_fee')->default(0); // China domestic delivery (BDT)
            $table->decimal('weight_kg', 8, 3)->nullable();
            $table->integer('shipping_charge')->default(0); // BDT, set when weighed
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('updated_at')->useCurrent();

            $table->foreign('user_id')->references('id')->on('users');
            $table->index(['user_id', 'created_at'], 'orders_user_created_idx');
            $table->index(['status', 'created_at'], 'orders_status_created_idx');
            $table->index('created_at', 'orders_created_idx');
        });

        // Frozen copy of what the customer bought, at the price they paid.
        Schema::create('order_items', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('order_id');
            $table->unsignedBigInteger('product_id');
            $table->string('title', 500);
            $table->string('image', 600);
            $table->string('sku_id', 64)->nullable();
            $table->string('sku_label', 255)->default('');
            $table->integer('quantity');
            $table->decimal('unit_cny', 10, 2);
            $table->integer('unit_bdt');
            $table->integer('line_bdt');
            $table->string('source_url', 600);
            $table->string('vendor_id', 128)->nullable();
            $table->string('vendor_name', 255)->nullable();
            $table->decimal('weight_kg', 8, 3)->nullable(); // estimate, per unit

            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->index('order_id', 'order_items_order_idx');
            $table->index('product_id', 'order_items_product_idx');
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('order_id');
            $table->string('method', 10); // BKASH | NAGAD | CASH | ONLINE
            $table->string('purpose', 10); // ADVANCE | DUE
            $table->integer('amount');
            $table->string('sender_number', 20)->default('');
            $table->string('trx_id', 64);
            $table->string('status', 10)->default('PENDING'); // PENDING | VERIFIED | REJECTED
            $table->dateTime('created_at')->useCurrent();
            $table->dateTime('reviewed_at')->nullable();

            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->unique(['method', 'trx_id'], 'payments_method_trx_uq'); // a TrxID can't be used twice
            $table->index('order_id', 'payments_order_idx');
            $table->index(['status', 'created_at'], 'payments_status_created_idx');
        });

        Schema::create('order_events', function (Blueprint $table) {
            $table->increments('id');
            $table->unsignedInteger('order_id');
            $table->string('status', 20);
            $table->string('note', 500)->nullable();
            $table->boolean('by_admin')->default(false);
            $table->dateTime('created_at')->useCurrent();

            $table->foreign('order_id')->references('id')->on('orders')->cascadeOnDelete();
            $table->index(['order_id', 'created_at'], 'order_events_order_created_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_events');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('order_items');
        Schema::dropIfExists('orders');
        Schema::dropIfExists('users');
    }
};
