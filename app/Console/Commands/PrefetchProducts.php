<?php

namespace App\Console\Commands;

use App\Services\Products\OtapiProvider;
use App\Services\Products\ProductProvider;
use App\Services\Products\ProductService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Download FULL details (colours, sizes, price tiers) for a few products you will show in a demo.
 * Uses exactly 1 API call per product, even when PROVIDER_OFFLINE=1 is set in .env.
 */
class PrefetchProducts extends Command
{
    protected $signature = 'products:prefetch
        {target=4 : How many products, or one 1688 product id}
        {category? : Category slug (default: first home-page category)}';

    protected $description = 'Fetch full details for a few saved products (1 API call each)';

    public function handle(): int
    {
        // This command is the one place allowed to call the API while offline mode is on.
        $products = new ProductService(
            providerName: config('store.provider'),
            offlineFlag: false,
            apiKey: (string) config('store.rapidapi.key'),
            productTtl: (int) config('store.product_ttl'),
            searchTtl: (int) config('store.search_ttl'),
            pageSize: (int) config('store.page_size'),
        );
        if ($reason = $products->offlineReason()) {
            $this->error("✖ {$reason}");

            return self::FAILURE;
        }

        $target = (string) $this->argument('target');
        if (ProductService::isOfferId($target)) {
            $ids = [$target];
        } else {
            $count = min(20, max(1, (int) $target));
            $slug = $this->argument('category');
            $cat = DB::table('categories')
                ->when($slug, fn ($q) => $q->where('slug', $slug), fn ($q) => $q->where('is_active', true)->where('show_on_home', true)->orderBy('sort_order'))
                ->first();
            if (! $cat) {
                $this->error('✖ Category "'.($slug ?? '(home)').'" not found.');

                return self::FAILURE;
            }
            // Same cache key the site uses (provider|query|page|size).
            $query = mb_strtolower(trim(preg_replace('/\s+/u', ' ', $cat->keyword)));
            $key = sha1(app(ProductProvider::class)->name()."|{$query}|1|".config('store.page_size'));
            $page = DB::table('search_cache')->where('key', $key)->first();
            if (! $page) {
                $this->error("✖ No saved products for \"{$cat->name}\" yet — open that category on the site first.");

                return self::FAILURE;
            }
            $pageIds = json_decode($page->product_ids, true) ?: [];
            $withDetail = DB::table('products')->whereIn('id', $pageIds)->whereNotNull('detail_fetched_at')->pluck('id')->all();
            $ids = array_map('strval', array_slice(array_values(array_diff($pageIds, $withDetail)), 0, $count));
            $this->line("{$cat->name}: fetching ".count($ids).' product(s) = '.count($ids).' API call(s)');
        }

        foreach ($ids as $id) {
            try {
                $d = $products->refresh($id);
                $props = $d ? implode(' ', array_map(fn ($p) => "{$p['name']}(".count($p['values']).')', $d['props'])) : '';
                $this->line($d ? "✔ {$id}  ".($props ?: 'no variants').'  '.mb_substr($d['title'], 0, 50) : "✖ {$id} not found");
            } catch (Throwable $e) {
                $this->error("✖ {$id}: ".$e->getMessage());
            }
        }

        return self::SUCCESS;
    }
}
