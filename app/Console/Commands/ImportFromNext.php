<?php

namespace App\Console\Commands;

use App\Models\Category;
use App\Models\Setting;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Copy saved products (and optionally categories + settings) from the Next.js version's database
 * on the same MySQL server — so the API calls already spent there are not wasted.
 */
class ImportFromNext extends Command
{
    protected $signature = 'products:import-from
        {database=china_to_bd : Name of the other database on the same MySQL server}
        {--with-settings : Also copy categories and store settings (replaces this site\'s)}';

    protected $description = 'Copy saved products from the Next.js database (no API calls)';

    private const PRODUCT_COLUMNS = [
        'id', 'title', 'title_original', 'main_image', 'price_cny', 'sold', 'vendor_id', 'vendor_name', 'source_url',
        'weight_kg', 'min_order_qty', 'detail', 'detail_fetched_at', 'fetched_at', 'updated_at', 'custom_title',
        'fixed_price_bdt', 'markup_percent', 'weight_override_kg', 'is_hidden', 'is_featured', 'held_price_cny',
        'prev_price_cny', 'price_change_pending', 'price_changed_at',
    ];

    public function handle(): int
    {
        $src = (string) $this->argument('database');
        if (! preg_match('/^[A-Za-z0-9_]+$/', $src)) {
            $this->error('Database name may only contain letters, numbers and _.');

            return self::FAILURE;
        }
        $exists = DB::selectOne('select count(*) as n from information_schema.tables where table_schema = ? and table_name = ?', [$src, 'products']);
        if (! $exists || ! $exists->n) {
            $this->error("No products table in database \"{$src}\".");

            return self::FAILURE;
        }

        // The table/column names are identical, so one INSERT … SELECT copies everything (existing rows are kept).
        // Columns added by later Next.js migrations may be missing there: copy only what exists.
        $srcCols = array_column(DB::select('select column_name as c from information_schema.columns where table_schema = ? and table_name = ?', [$src, 'products']), 'c');
        $cols = implode(', ', array_map(fn ($c) => "`{$c}`", array_values(array_intersect(self::PRODUCT_COLUMNS, $srcCols))));
        $n = DB::affectingStatement("insert ignore into products ({$cols}) select {$cols} from `{$src}`.`products`");
        $this->info("✔ {$n} products copied");
        $n = DB::affectingStatement("insert ignore into search_cache (`key`, `query`, `page`, `total`, `product_ids`, `expires_at`, `created_at`)
            select `key`, `query`, `page`, `total`, `product_ids`, `expires_at`, `created_at` from `{$src}`.`search_cache`");
        $this->info("✔ {$n} saved search pages copied");

        if ($this->option('with-settings')) {
            DB::transaction(function () use ($src) {
                DB::table('categories')->delete();
                DB::statement("insert into categories (id, name, slug, keyword, icon, sort_order, show_on_home, is_active)
                    select id, name, slug, keyword, icon, sort_order, show_on_home, is_active from `{$src}`.`categories`");
                DB::table('settings')->delete();
                $s = 'id, site_name, tagline, cny_rate, markup_percent, air_rate_per_kg, air_rate_special_per_kg, sea_rate_per_kg, '
                    .'sea_rate_special_per_kg, sea_min_kg, advance_percent, min_order_bdt, bkash_number, nagad_number, phone, whatsapp, '
                    .'email, address_bd, address_cn, shipping_notice';
                DB::statement("insert into settings ({$s}) select {$s} from `{$src}`.`settings`");
            });
            Category::forgetCache();
            Setting::forgetCache();
            $this->info('✔ Categories and settings copied');
        }

        return self::SUCCESS;
    }
}
