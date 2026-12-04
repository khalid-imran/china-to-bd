<?php

namespace App\Console\Commands;

use App\Models\Category;
use App\Services\Products\ProductService;
use Illuminate\Console\Command;
use Throwable;

/** Refresh category pages in the background so visitors never wait for the API. Runs nightly (routes/console.php). */
class SyncProducts extends Command
{
    protected $signature = 'products:sync
        {pages=1 : Pages per category (each page = 1 API call)}
        {--home : Only the categories shown on the home page}';

    protected $description = 'Refresh every active category from the 1688 API and remove old search pages';

    public function handle(ProductService $products): int
    {
        if ($reason = $products->offlineReason()) {
            $this->warn("Skipped: {$reason}.");
            $this->info('Removed '.$products->purgeExpiredSearches().' old search pages.');

            return self::SUCCESS;
        }
        $pages = max(1, (int) $this->argument('pages'));
        $calls = 0;
        $cats = array_filter(Category::active(), fn ($c) => ! $this->option('home') || $c['showOnHome']);
        foreach ($cats as $c) {
            for ($page = 1; $page <= $pages; $page++) {
                try {
                    $r = $products->search($c['keyword'], null, $page, force: true);
                    $calls++;
                    $this->line("✔ {$c['name']} p{$page}: ".count($r['items'])." items (total {$r['total']})");
                } catch (Throwable $e) {
                    $this->error("✖ {$c['name']} p{$page}: ".$e->getMessage());
                }
            }
        }
        $purged = $products->purgeExpiredSearches();
        $this->info("Done. {$calls} API calls, {$purged} old search pages removed.");

        return self::SUCCESS;
    }
}
