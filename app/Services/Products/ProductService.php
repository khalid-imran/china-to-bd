<?php

namespace App\Services\Products;

use App\Support\Text;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Product cache layer: the API provider is only called when our own database doesn't
 * already have fresh data. Pages read from MySQL; the API is the fallback.
 *
 * Products travel as camelCase arrays (see ProductProvider) straight to the Vue pages.
 */
class ProductService
{
    /** Columns the grid needs — never select the big `detail` JSON for lists. */
    public const SUMMARY_COLUMNS = [
        'id', 'title', 'title_original', 'main_image', 'price_cny', 'sold', 'vendor_id', 'vendor_name',
        'source_url', 'weight_kg', 'min_order_qty', 'custom_title', 'fixed_price_bdt', 'markup_percent',
        'weight_override_kg', 'is_featured', 'held_price_cny',
    ];

    private ?ProductProvider $resolved = null;

    public function __construct(
        private readonly string $providerName,
        private readonly bool $offlineFlag,
        private readonly string $apiKey,
        private readonly int $productTtl,
        private readonly int $searchTtl,
        private readonly int $pageSize = 40,
        private readonly int $maxPage = 50,
    ) {}

    public static function isOfferId(mixed $id): bool
    {
        return is_scalar($id) && preg_match('/^\d{6,16}$/', (string) $id) === 1;
    }

    public function pageSize(): int
    {
        return $this->pageSize;
    }

    public function maxPage(): int
    {
        return $this->maxPage;
    }

    /** Why the API is not used right now (null = online). Shown in the admin panel. */
    public function offlineReason(): ?string
    {
        if ($this->offlineFlag) {
            return 'Offline mode is on (PROVIDER_OFFLINE=1)';
        }
        if ($this->providerName === 'otapi' && $this->apiKey === '') {
            return 'No API key (RAPIDAPI_KEY is empty)';
        }

        return null;
    }

    /** Offline = never call the API; serve only what is already saved in MySQL. */
    public function isOffline(): bool
    {
        return $this->offlineReason() !== null;
    }

    public function providerName(): string
    {
        return $this->providerName;
    }

    public function provider(): ProductProvider
    {
        return $this->resolved ??= app(ProductProvider::class);
    }

    // ── row ⇄ array mapping ─────────────────────────────────────

    /**
     * Admin overrides win over API data (title, price, weight). While a price change waits
     * for review, every price (tiers, variants) is scaled back to the last approved price,
     * so customers keep paying what the admin approved.
     */
    private function applyOverrides(array $p, object $o): array
    {
        $held = $o->held_price_cny !== null ? (float) $o->held_price_cny : null;
        if ($held && $p['priceCny'] > 0 && abs($held - $p['priceCny']) >= 0.01) {
            $f = $held / $p['priceCny'];
            $p['priceCny'] = $held;
            if (isset($p['priceTiers'])) {
                $p['priceTiers'] = array_map(fn ($t) => ['minQty' => $t['minQty'], 'priceCny' => round($t['priceCny'] * $f, 2)], $p['priceTiers']);
            }
            if (isset($p['skus'])) {
                $p['skus'] = array_map(fn ($s) => ['priceCny' => round($s['priceCny'] * $f, 2)] + $s, $p['skus']);
            }
        }
        $custom = trim((string) ($o->custom_title ?? ''));
        $p['title'] = $custom !== '' ? $custom : $p['title'];
        if ($o->weight_override_kg !== null) {
            $p['weightKg'] = (float) $o->weight_override_kg;
        }
        $p['fixedPriceBdt'] = $o->fixed_price_bdt !== null ? (int) $o->fixed_price_bdt : null;
        $p['markupPercent'] = $o->markup_percent !== null ? (float) $o->markup_percent : null;
        $p['isFeatured'] = (bool) $o->is_featured;

        return $p;
    }

    public function rowToSummary(object $r): array
    {
        $title = Text::cleanTitle((string) $r->title) ?: (string) $r->title;

        return $this->applyOverrides([
            'id' => (string) $r->id,
            'title' => $title,
            'titleOriginal' => $r->title_original,
            'mainImage' => (string) $r->main_image,
            'priceCny' => (float) $r->price_cny,
            'sold' => (int) $r->sold,
            'vendorId' => $r->vendor_id,
            'vendorName' => $r->vendor_name,
            'sourceUrl' => $r->source_url ?: "https://detail.1688.com/offer/{$r->id}.html",
            'weightKg' => $r->weight_kg === null ? null : (float) $r->weight_kg,
            'minOrderQty' => (int) $r->min_order_qty,
        ], $r);
    }

    private function summaryToRow(array $p, string $now): array
    {
        return [
            'id' => (int) $p['id'],
            'title' => mb_substr((string) $p['title'], 0, 500),
            'title_original' => isset($p['titleOriginal']) ? mb_substr((string) $p['titleOriginal'], 0, 500) : null,
            'main_image' => mb_substr((string) $p['mainImage'], 0, 600),
            'price_cny' => round((float) $p['priceCny'], 2),
            'sold' => max(0, (int) round((float) $p['sold'])),
            'vendor_id' => isset($p['vendorId']) ? mb_substr((string) $p['vendorId'], 0, 128) : null,
            'vendor_name' => isset($p['vendorName']) ? mb_substr((string) $p['vendorName'], 0, 255) : null,
            'source_url' => mb_substr((string) $p['sourceUrl'], 0, 600),
            'weight_kg' => isset($p['weightKg']) && $p['weightKg'] ? round((float) $p['weightKg'], 3) : null,
            'min_order_qty' => max(1, (int) ($p['minOrderQty'] ?? 1)),
            'fetched_at' => $now,
            'updated_at' => $now,
        ];
    }

    /** One multi-row INSERT … ON DUPLICATE KEY UPDATE for a whole result page. */
    private function upsertSummaries(array $items): void
    {
        $now = now()->format('Y-m-d H:i:s');
        $rows = [];
        foreach ($items as $p) {
            if (self::isOfferId($p['id'])) {
                $rows[] = $this->summaryToRow($p, $now);
            }
        }
        if (! $rows) {
            return;
        }
        DB::table('products')->upsert($rows, ['id'], [
            'title', 'title_original', 'main_image', 'sold', 'vendor_id', 'vendor_name', 'fetched_at', 'updated_at',
            // Search results only carry a "from" price; once full details exist, those prices are the truth.
            'price_cny' => DB::raw('if(detail_fetched_at is null, values(price_cny), price_cny)'),
            'weight_kg' => DB::raw('coalesce(values(weight_kg), weight_kg)'),
        ]);
    }

    private function upsertDetail(array $d): void
    {
        $id = (int) $d['id'];
        $before = DB::table('products')->where('id', $id)->first(['price_cny', 'detail_fetched_at', 'held_price_cny']);

        $now = now()->format('Y-m-d H:i:s');
        $row = $this->summaryToRow($d, $now) + [
            'detail' => json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION),
            'detail_fetched_at' => $now,
        ];
        $update = array_keys($row);
        unset($update[array_search('id', $update, true)]);
        DB::table('products')->upsert([$row], ['id'], array_values($update));

        // Price-change review: compare full-detail prices only (search "from" prices are not comparable).
        if ($before && $before->detail_fetched_at) {
            $approved = $before->held_price_cny !== null ? (float) $before->held_price_cny : (float) $before->price_cny;
            if (abs($d['priceCny'] - $approved) < 0.01) {
                // Back to the approved price → nothing to review.
                if ($before->held_price_cny !== null) {
                    DB::table('products')->where('id', $id)->update(['held_price_cny' => null, 'prev_price_cny' => null, 'price_change_pending' => false]);
                }
            } elseif (abs($d['priceCny'] - (float) $before->price_cny) >= 0.01 || $before->held_price_cny === null) {
                // New price from 1688 → keep selling at the approved price and ask the admin.
                DB::table('products')->where('id', $id)->update([
                    'held_price_cny' => $approved,
                    'prev_price_cny' => $approved,
                    'price_change_pending' => true,
                    'price_changed_at' => $now,
                ]);
            }
        }
    }

    // ── search ──────────────────────────────────────────────────

    private function searchKey(string $query, int $page): string
    {
        return sha1("{$this->providerName}|{$query}|{$page}|{$this->pageSize}");
    }

    /** @param  array<int, int|string>  $ids  @return array<int, array> in the given order */
    public function loadByIds(array $ids): array
    {
        if (! $ids) {
            return [];
        }
        $rows = DB::table('products')
            ->whereIn('id', array_map('intval', $ids))
            ->where('is_hidden', false)
            ->get(self::SUMMARY_COLUMNS)
            ->keyBy('id');
        $out = [];
        foreach ($ids as $id) {
            if ($r = $rows->get((int) $id)) {
                $out[] = $this->rowToSummary($r);
            }
        }

        return $out;
    }

    private function page(string $query, int $page, int $total, array $items, bool $fromCache): array
    {
        return compact('query', 'page', 'total', 'items', 'fromCache');
    }

    /**
     * Keyword or image search. Serves a cached page from MySQL when fresh; otherwise calls
     * the API once, stores every product, and caches the ordered id list. If the API fails,
     * an expired cached page (or a search over saved products) is served instead of an error.
     *
     * With $cachedOnly = true it never calls the API: it returns null when the API would be needed
     * (pages use this to answer instantly from MySQL, or show a skeleton and load the rest after).
     *
     * @return array{query: string, page: int, total: int, items: array, fromCache: bool}|null
     */
    public function search(?string $keyword, ?string $imageUrl = null, int $page = 1, bool $force = false, bool $cachedOnly = false): ?array
    {
        $keyword = mb_substr(trim(preg_replace('/\s+/u', ' ', (string) $keyword) ?? ''), 0, 200);
        $imageUrl = trim((string) $imageUrl);
        $query = $imageUrl !== '' ? "img:{$imageUrl}" : mb_strtolower($keyword);
        $page = min(max(1, $page), $this->maxPage);
        if ($query === '') {
            return $this->page($query, $page, 0, [], true);
        }

        $key = $this->searchKey($query, $page);
        $cached = DB::table('search_cache')->where('key', $key)->first();
        $fromCached = fn () => $this->page($query, $page, (int) $cached->total, $this->loadByIds(json_decode($cached->product_ids, true) ?: []), true);

        if ($cached && ! $force && Carbon::parse($cached->expires_at)->isFuture()) {
            return $fromCached();
        }
        if ($this->isOffline()) {
            // Offline (or no API key): what we saved before for this search, else a search over saved products.
            return $cached ? $fromCached() : $this->searchSaved($keyword, $page, $query);
        }
        if ($cachedOnly) {
            return null;
        }

        try {
            $result = $this->provider()->search($keyword ?: null, $imageUrl ?: null, $page, $this->pageSize);
            $items = array_values(array_filter($result['items'], fn ($p) => self::isOfferId($p['id']) && $p['priceCny'] > 0));
            $this->upsertSummaries($items);
            $ids = array_map(fn ($p) => (int) $p['id'], $items);
            $now = now();
            DB::table('search_cache')->upsert([[
                'key' => $key,
                'query' => mb_substr($query, 0, 500),
                'page' => $page,
                'total' => (int) $result['total'],
                'product_ids' => json_encode($ids),
                'expires_at' => $now->copy()->addSeconds($this->searchTtl)->format('Y-m-d H:i:s'),
                'created_at' => $now->format('Y-m-d H:i:s'),
            ]], ['key'], ['total', 'product_ids', 'expires_at', 'created_at']);

            // Re-read from MySQL so admin overrides (price, title) and hidden products apply.
            return $this->page($query, $page, (int) $result['total'], $this->loadByIds($ids), false);
        } catch (Throwable $e) {
            Log::warning('[search] provider failed: '.$e->getMessage());

            return $cached ? $fromCached() : $this->searchSaved($keyword, $page, $query);
        }
    }

    /**
     * Search only the products already saved in MySQL (used when the API is unavailable).
     * Matches any of the words in the title (or the admin's custom title), best sellers first.
     */
    public function searchSaved(string $keyword, int $page, ?string $query = null): array
    {
        $query ??= $keyword;
        $words = array_slice(array_values(array_filter(
            preg_split('/\s+/u', mb_strtolower($keyword)) ?: [],
            fn ($w) => mb_strlen($w) >= 2,
        )), 0, 6);
        if (! $words) {
            return $this->page($query, $page, 0, [], true);
        }
        $match = function ($q) use ($words) {
            $q->where('is_hidden', false)->where(function ($q) use ($words) {
                foreach ($words as $w) {
                    $like = '%'.Text::likeEscape($w).'%';
                    $q->orWhere('title', 'like', $like)->orWhere('custom_title', 'like', $like);
                }
            });
        };
        $total = DB::table('products')->where($match)->count();
        $rows = DB::table('products')->where($match)
            ->orderByDesc('is_featured')->orderByDesc('sold')->orderByDesc('id')
            ->limit($this->pageSize)->offset(($page - 1) * $this->pageSize)
            ->get(self::SUMMARY_COLUMNS);

        return $this->page($query, $page, $total, $rows->map(fn ($r) => $this->rowToSummary($r))->all(), true);
    }

    /** Featured products for the home page (picked in Admin → Products). */
    public function featured(int $limit = 12): array
    {
        return DB::table('products')
            ->where('is_featured', true)->where('is_hidden', false)
            ->orderByDesc('updated_at')->limit($limit)
            ->get(self::SUMMARY_COLUMNS)
            ->map(fn ($r) => $this->rowToSummary($r))->all();
    }

    // ── product detail ──────────────────────────────────────────

    /** True when showing this product needs an API call first (nothing saved yet, API online). */
    public function needsFetch(string $id): bool
    {
        if (! self::isOfferId($id) || $this->isOffline()) {
            return false;
        }
        $row = DB::table('products')->where('id', (int) $id)->first(['is_hidden', 'detail_fetched_at']);

        return ! $row || (! $row->is_hidden && ! $row->detail_fetched_at);
    }

    /**
     * Product page data. Fresh cache → instant. Stale cache → returned immediately with
     * stale=true (the controller refreshes after the response is sent). Not cached → fetched now.
     *
     * @return array{product: array, stale: bool}|null
     */
    public function detail(string $id): ?array
    {
        if (! self::isOfferId($id)) {
            return null;
        }
        $row = DB::table('products')->where('id', (int) $id)
            ->first([...self::SUMMARY_COLUMNS, 'is_hidden', 'detail', 'detail_fetched_at']);
        if ($row && $row->is_hidden) {
            return null; // hidden by admin
        }

        if ($row && $row->detail && $row->detail_fetched_at) {
            $d = json_decode($row->detail, true);
            if (is_array($d)) {
                $age = Carbon::parse($row->detail_fetched_at)->diffInSeconds(now(), true);
                $outdated = ($d['mapVersion'] ?? 1) < OtapiProvider::MAP_VERSION;

                return [
                    'product' => $this->applyOverrides($this->repairStored($d), $row),
                    'stale' => ! $this->isOffline() && ($outdated || $age > $this->productTtl),
                ];
            }
        }

        $summary = $row ? $this->summaryOnly($this->rowToSummary($row)) : null;
        if ($this->isOffline()) {
            return $summary ? ['product' => $summary, 'stale' => false] : null;
        }
        try {
            $fresh = $this->refresh($id);

            return $fresh ? ['product' => $row ? $this->applyOverrides($fresh, $row) : $fresh, 'stale' => false] : null;
        } catch (Throwable $e) {
            // API down: show what the search result told us rather than an error page.
            Log::warning("[product] provider failed for {$id}: ".$e->getMessage());
            if ($summary) {
                return ['product' => $summary, 'stale' => false];
            }
            throw $e;
        }
    }

    /**
     * Records saved by an older mapping can have SKUs that point at property names the prop
     * list doesn't contain (e.g. "颜色"/"菱格白色"). Rebuild the props from the SKUs so every
     * variant is selectable, and treat an all-zero stock as "unknown".
     */
    private function repairStored(array $d): array
    {
        $d += ['images' => [], 'props' => [], 'skus' => [], 'priceTiers' => [], 'specs' => []];
        if (($d['mapVersion'] ?? 1) >= OtapiProvider::MAP_VERSION) {
            return $d;
        }
        $known = array_column($d['props'], 'pid');
        $broken = false;
        foreach ($d['skus'] as $s) {
            foreach (array_keys($s['props'] ?? []) as $pid) {
                if (! in_array((string) $pid, array_map('strval', $known), true)) {
                    $broken = true;
                }
            }
        }
        if ($broken) {
            $map = [];
            foreach ($d['skus'] as $s) {
                foreach ($s['props'] ?? [] as $pid => $vid) {
                    $map[$pid] ??= ['pid' => (string) $pid, 'name' => (string) $pid, 'values' => []];
                    if (! in_array($vid, array_column($map[$pid]['values'], 'vid'), true)) {
                        $map[$pid]['values'][] = ['vid' => $vid, 'name' => $vid];
                    }
                }
            }
            $d['props'] = array_values($map);
        }
        if ($d['skus'] && ! array_filter($d['skus'], fn ($s) => $s['stock'] > 0)) {
            $d['skus'] = array_map(fn ($s) => ['stock' => -1] + $s, $d['skus']);
        }
        $d['priceCny'] = ($d['priceTiers'][0]['priceCny'] ?? 0) ?: $d['priceCny'];
        $d['title'] = Text::cleanTitle($d['title']) ?: $d['title'];

        return $d;
    }

    /** Product built from search-result data only (no variants). Shown when details can't be fetched. */
    private function summaryOnly(array $s): array
    {
        return $s + ['images' => [$s['mainImage']], 'props' => [], 'skus' => [], 'priceTiers' => [], 'specs' => [], 'partial' => true];
    }

    /** Fetch one product from the API and store it. Returns null if it no longer exists. */
    public function refresh(string $id): ?array
    {
        if (! self::isOfferId($id) || $this->isOffline()) {
            return null;
        }
        $detail = $this->provider()->getProduct($id);
        if (! $detail || $detail['priceCny'] <= 0) {
            return null;
        }
        $this->upsertDetail($detail);

        return $detail;
    }

    /**
     * Used at checkout: make sure every product's price/stock was checked recently.
     * Network calls happen here, OUTSIDE any DB transaction.
     *
     * @param  array<int, string>  $ids
     * @return array<string, array> id → detail (hidden or unknown products are left out)
     */
    public function freshProducts(array $ids, int $maxAgeSeconds = 3600): array
    {
        $unique = array_values(array_unique(array_filter(array_map('strval', $ids), [self::class, 'isOfferId'])));
        if (! $unique) {
            return [];
        }
        $rows = DB::table('products')
            ->whereIn('id', array_map('intval', $unique))
            ->where('is_hidden', false) // hidden = not for sale
            ->get([...self::SUMMARY_COLUMNS, 'detail', 'detail_fetched_at'])
            ->keyBy(fn ($r) => (string) $r->id);

        $lastKnown = function (object $r): array {
            $d = $r->detail ? json_decode($r->detail, true) : null;

            return is_array($d) ? $this->applyOverrides($this->repairStored($d), $r) : $this->summaryOnly($this->rowToSummary($r));
        };

        $out = [];
        foreach ($unique as $id) {
            $r = $rows->get($id);
            if (! $r) {
                continue; // unknown or hidden product
            }
            $d = $r->detail ? json_decode($r->detail, true) : null;
            $fresh = is_array($d) && $r->detail_fetched_at
                && ($d['mapVersion'] ?? 1) >= OtapiProvider::MAP_VERSION
                && Carbon::parse($r->detail_fetched_at)->diffInSeconds(now(), true) < $maxAgeSeconds;
            if ($fresh || $this->isOffline()) {
                $out[$id] = $lastKnown($r);

                continue;
            }
            try {
                $new = $this->refresh($id);
                if ($new) {
                    $out[$id] = $this->applyOverrides($new, $r);
                }
            } catch (Throwable $e) {
                // API down: fall back to the last known data rather than blocking the order.
                Log::warning("[checkout] refresh failed for {$id}: ".$e->getMessage());
                $out[$id] = $lastKnown($r);
            }
        }

        return $out;
    }

    /** Remove search pages that expired more than a week ago (run by the scheduler). */
    public function purgeExpiredSearches(): int
    {
        return DB::table('search_cache')->where('expires_at', '<', now()->subDays(7)->format('Y-m-d H:i:s'))->delete();
    }
}
