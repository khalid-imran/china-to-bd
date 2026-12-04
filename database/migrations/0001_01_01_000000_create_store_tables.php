<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Catalogue + settings. Same tables and columns as the Next.js version, so saved
 * products can be copied across with `php artisan products:import-from <database>`.
 * Money in BDT is whole taka (int); money in CNY is decimal(10,2).
 */
return new class extends Migration
{
    public function up(): void
    {
        // One row per 1688 offer. Search results fill the summary columns; the product page adds `detail`.
        Schema::create('products', function (Blueprint $table) {
            $table->unsignedBigInteger('id')->primary(); // 1688 offer id, e.g. 928951972217
            $table->string('title', 500);
            $table->string('title_original', 500)->nullable();
            $table->string('main_image', 600);
            $table->decimal('price_cny', 10, 2);
            $table->integer('sold')->default(0);
            $table->string('vendor_id', 128)->nullable();
            $table->string('vendor_name', 255)->nullable();
            $table->string('source_url', 600);
            $table->decimal('weight_kg', 8, 3)->nullable();
            $table->integer('min_order_qty')->default(1);
            $table->json('detail')->nullable();
            $table->dateTime('detail_fetched_at')->nullable();
            $table->dateTime('fetched_at')->useCurrent();
            $table->dateTime('updated_at')->useCurrent();

            // Admin overrides (never touched by API refreshes)
            $table->string('custom_title', 500)->nullable();
            $table->integer('fixed_price_bdt')->nullable();
            $table->decimal('markup_percent', 5, 2)->nullable();
            $table->decimal('weight_override_kg', 8, 3)->nullable();
            $table->boolean('is_hidden')->default(false);
            $table->boolean('is_featured')->default(false);

            // Price-change review: the store keeps selling at held_price_cny until the admin decides.
            $table->decimal('held_price_cny', 10, 2)->nullable();
            $table->decimal('prev_price_cny', 10, 2)->nullable();
            $table->boolean('price_change_pending')->default(false);
            $table->dateTime('price_changed_at')->nullable();

            $table->index('updated_at', 'products_updated_at_idx');
            $table->index(['is_featured', 'updated_at'], 'products_featured_idx');
            $table->index(['price_change_pending', 'price_changed_at'], 'products_price_change_idx');
        });

        // Cached search / category result pages: an ordered list of product ids.
        Schema::create('search_cache', function (Blueprint $table) {
            $table->string('key', 64)->primary(); // sha1(provider|query|page|pageSize)
            $table->string('query', 500);
            $table->integer('page');
            $table->integer('total');
            $table->json('product_ids');
            $table->dateTime('expires_at');
            $table->dateTime('created_at')->useCurrent();
            $table->index('expires_at', 'search_cache_expires_idx');
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->increments('id');
            $table->string('name', 100);
            $table->string('slug', 120)->unique('categories_slug_uq');
            $table->string('keyword', 255); // search keyword sent to the API
            $table->string('icon', 16)->nullable(); // emoji shown in the sidebar
            $table->integer('sort_order')->default(0);
            $table->boolean('show_on_home')->default(true);
            $table->boolean('is_active')->default(true);
            $table->index(['is_active', 'sort_order'], 'categories_active_sort_idx');
        });

        // Single-row store settings (id = 1). Edited in Admin → Settings.
        Schema::create('settings', function (Blueprint $table) {
            $table->unsignedInteger('id')->primary()->default(1);
            $table->string('site_name', 100)->default('ImportBD');
            $table->string('tagline', 200)->default('China wholesale, delivered to your door');
            $table->decimal('cny_rate', 8, 3)->default(17.5); // 1 CNY = x BDT
            $table->decimal('markup_percent', 5, 2)->default(10);
            $table->integer('air_rate_per_kg')->default(750);
            $table->integer('air_rate_special_per_kg')->default(1250); // electronics, cosmetics, branded
            $table->integer('sea_rate_per_kg')->default(170);
            $table->integer('sea_rate_special_per_kg')->default(400);
            $table->integer('sea_min_kg')->default(100);
            $table->integer('advance_percent')->default(100); // % of product price paid at checkout
            $table->integer('min_order_bdt')->default(0);
            $table->string('bkash_number', 20)->default('');
            $table->string('nagad_number', 20)->default('');
            $table->string('phone', 30)->default('');
            $table->string('whatsapp', 30)->default('');
            $table->string('email', 120)->default('');
            $table->string('address_bd', 300)->default('');
            $table->string('address_cn', 300)->default('');
            $table->text('shipping_notice')->nullable();
            $table->dateTime('updated_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('settings');
        Schema::dropIfExists('categories');
        Schema::dropIfExists('search_cache');
        Schema::dropIfExists('products');
    }
};
