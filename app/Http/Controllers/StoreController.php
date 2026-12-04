<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Services\Products\ProductService;
use App\Support\LinkParser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

use function Illuminate\Support\defer;

/**
 * Catalogue pages. Data saved in MySQL is sent with the page (instant); anything that needs a
 * 1688 API call is "deferred": the page shows a skeleton and loads it right after.
 */
class StoreController extends Controller
{
    public function __construct(private readonly ProductService $products) {}

    /** Search that never throws (a failed API call shows an empty state instead of an error page). */
    private function safeSearch(string $keyword, int $page = 1): ?array
    {
        try {
            return $this->products->search($keyword, null, $page);
        } catch (Throwable $e) {
            Log::warning('[search] '.$e->getMessage());

            return null;
        }
    }

    public function home(Request $request): Response
    {
        $sections = array_values(array_filter(Category::active(), fn ($c) => $c['showOnHome']));
        // Later requests from this page (deferred / on-scroll rows) only need their own row.
        $partial = $request->hasHeader('X-Inertia-Partial-Data');
        $props = [
            'featured' => fn () => $this->products->featured(12),
            'sections' => fn () => array_map(fn ($c) => [
                'key' => "section_{$c['id']}", 'name' => $c['name'], 'slug' => $c['slug'], 'icon' => $c['icon'],
            ], $sections),
        ];
        foreach ($sections as $i => $c) {
            $load = fn () => array_slice($this->safeSearch($c['keyword'])['items'] ?? [], 0, 12);
            if ($i === 0) {
                // First row: in the page when saved, otherwise loaded right after the page shows.
                $hit = $partial ? null : $this->products->search($c['keyword'], null, 1, cachedOnly: true);
                $props["section_{$c['id']}"] = $hit ? array_slice($hit['items'], 0, 12) : Inertia::defer($load, 'first');
            } else {
                // Lower rows load when scrolled into view (saves work and API quota).
                $props["section_{$c['id']}"] = Inertia::optional($load);
            }
        }

        return Inertia::render('Home', $props);
    }

    public function category(string $slug): Response
    {
        $category = Category::bySlug($slug);
        abort_unless($category, 404);

        $hit = $this->products->search($category['keyword'], null, 1, cachedOnly: true);
        $toProps = fn (?array $r) => $r ? [
            'total' => $r['total'],
            'items' => $r['items'],
            'hasMore' => $r['total'] > $this->products->pageSize(),
        ] : null;

        return Inertia::render('Category', [
            'category' => ['name' => $category['name'], 'slug' => $category['slug'], 'icon' => $category['icon']],
            'result' => $hit ? $toProps($hit) : Inertia::defer(fn () => $toProps($this->safeSearch($category['keyword']))),
        ]);
    }

    public function search(Request $request): Response|\Illuminate\Http\RedirectResponse
    {
        $q = trim((string) $request->query('q', ''));
        $img = (string) $request->query('img', '');
        $img = preg_match('/^[a-f0-9-]{36}\.(jpg|png|webp)$/', $img) ? $img : '';
        $page = max(1, min($this->products->maxPage(), (int) $request->query('page', 1)));

        if ($q !== '' && ($offerId = LinkParser::offerId($q))) {
            return redirect("/product/{$offerId}");
        }
        if ($q === '' && $img === '') {
            return Inertia::render('Search', ['q' => '', 'img' => '', 'page' => 1, 'result' => null, 'pageSize' => $this->products->pageSize()]);
        }

        $imageUrl = $img ? rtrim(config('app.url'), '/')."/uploads/{$img}" : null;
        $keyword = $img ? null : $q;
        $run = function (bool $cachedOnly) use ($keyword, $imageUrl, $page) {
            try {
                $r = $this->products->search($keyword, $imageUrl, $page, cachedOnly: $cachedOnly);
            } catch (Throwable $e) {
                Log::warning('[search page] '.$e->getMessage());

                return $cachedOnly ? null : false;
            }

            return $r ? [
                'total' => $r['total'],
                'items' => $r['items'],
                'hasMore' => ! $imageUrl && $page === 1 && $r['total'] > $this->products->pageSize(),
            ] : null;
        };
        $hit = $run(true);

        return Inertia::render('Search', [
            'q' => $q,
            'img' => $img,
            'page' => $page,
            'pageSize' => $this->products->pageSize(),
            // false = search failed (shown as "unavailable")
            'result' => $hit ?? Inertia::defer(fn () => $run(false)),
        ]);
    }

    /** Next page for infinite scroll (JSON). Served from MySQL when saved, else fetched once and saved. */
    public function more(Request $request): JsonResponse
    {
        $page = (int) $request->query('page', 0);
        if ($page < 2 || $page > $this->products->maxPage()) {
            return response()->json(['items' => [], 'hasMore' => false]);
        }
        $keyword = '';
        if ($cat = $request->query('cat')) {
            $keyword = Category::bySlug(mb_substr((string) $cat, 0, 120))['keyword'] ?? '';
        } elseif ($q = $request->query('q')) {
            $keyword = mb_substr(trim((string) $q), 0, 200);
        }
        if ($keyword === '') {
            return response()->json(['items' => [], 'hasMore' => false]);
        }
        $r = $this->safeSearch($keyword, $page);
        if (! $r) {
            return response()->json(['items' => [], 'hasMore' => false], 503);
        }

        return response()->json([
            'items' => $r['items'],
            'hasMore' => count($r['items']) > 0 && $page * $this->products->pageSize() < $r['total'] && $page < $this->products->maxPage(),
        ]);
    }

    public function product(string $id): Response
    {
        abort_unless(ProductService::isOfferId($id), 404);

        if ($this->products->needsFetch($id)) {
            // Never seen this product: show the page frame now, fetch from 1688 right after.
            return Inertia::render('Product', [
                'id' => $id,
                'product' => Inertia::defer(fn () => $this->loadProduct($id)),
            ]);
        }

        $result = $this->products->detail($id);
        abort_unless($result, 404);
        if ($result['stale']) {
            // Stale-while-revalidate: show saved data now, refresh from the API after the response is sent.
            defer(function () use ($id) {
                try {
                    $this->products->refresh($id);
                } catch (Throwable $e) {
                    Log::warning("[product] background refresh failed {$id}: ".$e->getMessage());
                }
            });
        }

        return Inertia::render('Product', ['id' => $id, 'product' => $this->forPage($result['product'])]);
    }

    private function loadProduct(string $id): ?array
    {
        try {
            $r = $this->products->detail($id);
        } catch (Throwable $e) {
            Log::warning("[product] {$id}: ".$e->getMessage());

            return null;
        }

        return $r ? $this->forPage($r['product']) : null;
    }

    /** Only the fields the page needs (keeps the page payload small). */
    private function forPage(array $p): array
    {
        $name = $p['vendorName'] ?? null;
        // 1688 sometimes returns an encoded seller id instead of a shop name — don't show that to customers.
        $p['supplierName'] = $name && ! preg_match('/^[A-Za-z0-9_-]{16,}$/', $name) ? $name : '1688 verified supplier';
        unset($p['vendorId'], $p['vendorName'], $p['titleOriginal'], $p['sourceUrl'], $p['mapVersion'], $p['videoUrl']);
        $p['images'] = array_slice($p['images'] ?? [], 0, 10);

        return $p;
    }

    public function howToOrder(): Response
    {
        return Inertia::render('HowToOrder');
    }

    public function cart(): Response
    {
        return Inertia::render('Cart');
    }
}
