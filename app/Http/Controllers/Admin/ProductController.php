<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Setting;
use App\Services\Products\ProductService;
use App\Support\Pricing;
use App\Support\Text;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

/** Saved products: admin overrides (title, price, weight, featured, hidden). API refreshes never overwrite them. */
class ProductController extends Controller
{
    private const PAGE = 50;

    private const FILTERS = [
        'all' => 'All',
        'featured' => '⭐ Featured',
        'edited' => '✏️ Edited',
        'hidden' => '🚫 Hidden',
        'full' => 'Full details',
        'basic' => 'Search data only',
    ];

    public function __construct(private readonly ProductService $products) {}

    public function index(Request $request): Response
    {
        $q = trim((string) $request->query('q', ''));
        $f = array_key_exists((string) $request->query('f'), self::FILTERS) ? (string) $request->query('f') : 'all';
        // Keyset cursor "<updatedAt unix>_<id>" (no OFFSET on a growing table).
        $before = (string) $request->query('before', '');
        [$cTs, $cId] = array_map('intval', array_pad(explode('_', $before, 2), 2, 0));

        $query = DB::table('products')
            ->select(['id', 'title', 'custom_title', 'main_image', 'price_cny', 'sold', 'weight_kg', 'weight_override_kg',
                'fixed_price_bdt', 'held_price_cny', 'price_change_pending', 'markup_percent', 'is_hidden', 'is_featured',
                'detail_fetched_at', 'updated_at'])
            ->orderByDesc('updated_at')->orderByDesc('id')
            ->limit(self::PAGE + 1);
        if ($q !== '') {
            if (ProductService::isOfferId($q)) {
                $query->where('id', (int) $q);
            } else {
                $term = '%'.Text::likeEscape($q).'%';
                $query->where(fn ($w) => $w->where('title', 'like', $term)->orWhere('custom_title', 'like', $term));
            }
        }
        match ($f) {
            'featured' => $query->where('is_featured', true),
            'hidden' => $query->where('is_hidden', true),
            'full' => $query->whereNotNull('detail_fetched_at'),
            'basic' => $query->whereNull('detail_fetched_at'),
            'edited' => $query->where(fn ($w) => $w->whereNotNull('custom_title')->orWhereNotNull('fixed_price_bdt')
                ->orWhereNotNull('markup_percent')->orWhereNotNull('weight_override_kg')),
            default => null,
        };
        if ($cTs && $cId) {
            $at = Carbon::createFromTimestampUTC($cTs)->format('Y-m-d H:i:s');
            $query->where(fn ($w) => $w->where('updated_at', '<', $at)->orWhere(fn ($x) => $x->where('updated_at', $at)->where('id', '<', $cId)));
        }

        $rows = $query->get();
        $list = $rows->take(self::PAGE);
        $stats = DB::table('products')->selectRaw(
            'count(*) as total, coalesce(sum(is_featured), 0) as featured, coalesce(sum(is_hidden), 0) as hidden, coalesce(sum(detail_fetched_at is not null), 0) as full'
        )->first();
        $s = Setting::current();
        $pricing = Setting::pricing();

        $items = $list->map(function ($p) use ($s, $pricing) {
            $markup = $p->markup_percent !== null ? (float) $p->markup_percent : null;
            $fixed = $p->fixed_price_bdt !== null ? (int) $p->fixed_price_bdt : null;
            $sellCny = (float) ($p->held_price_cny ?? $p->price_cny);
            $weight = $p->weight_override_kg ?? $p->weight_kg;

            return [
                'id' => (string) $p->id,
                'title' => $p->custom_title ?: (Text::cleanTitle($p->title) ?: $p->title),
                'mainImage' => $p->main_image,
                'priceCny' => (float) $p->price_cny,
                'saleBdt' => Pricing::saleBdt($sellCny, $pricing, ['fixedPriceBdt' => $fixed, 'markupPercent' => $markup]),
                'priceRule' => $fixed ? 'fixed' : ($markup !== null ? "markup {$markup}%" : "auto ({$s['markupPercent']}%)"),
                'sold' => (int) $p->sold,
                'weightKg' => $weight !== null ? (float) $weight : null,
                'full' => $p->detail_fetched_at !== null,
                'isHidden' => (bool) $p->is_hidden,
                'isFeatured' => (bool) $p->is_featured,
                'edited' => $p->custom_title || $fixed || $markup !== null || $p->weight_override_kg !== null,
                'priceChangePending' => (bool) $p->price_change_pending,
            ];
        })->values()->all();
        $last = $list->last();

        return Inertia::render('Admin/Products/Index', [
            'products' => $items,
            'stats' => ['total' => (int) $stats->total, 'featured' => (int) $stats->featured, 'hidden' => (int) $stats->hidden, 'full' => (int) $stats->full],
            'filters' => array_map(fn ($k, $v) => [$k, $v], array_keys(self::FILTERS), self::FILTERS),
            'f' => $f,
            'q' => $q,
            'before' => $before,
            'nextBefore' => $rows->count() > self::PAGE && $last ? Carbon::parse($last->updated_at, 'UTC')->getTimestamp().'_'.$last->id : null,
        ]);
    }

    public function edit(string $id): Response
    {
        abort_unless(ProductService::isOfferId($id), 404);
        $p = Product::query()->findOrFail((int) $id);
        $d = is_array($p->detail) ? $p->detail : null;

        return Inertia::render('Admin/Products/Edit', [
            'product' => [
                'id' => (string) $p->id,
                'apiTitle' => Text::cleanTitle($p->title) ?: $p->title,
                'titleOriginal' => $p->title_original,
                'mainImage' => $p->main_image,
                'sourceUrl' => $p->source_url,
                'priceCny' => $p->price_cny,
                'heldPriceCny' => $p->held_price_cny,
                'priceChangePending' => $p->price_change_pending,
                'sold' => $p->sold,
                'weightKg' => $p->weight_kg,
                'vendorName' => $p->vendor_name,
                'detailFetchedAt' => $p->detail_fetched_at?->toIso8601String(),
                'hasDetail' => $d !== null,
                'skuCount' => count($d['skus'] ?? []),
                'propNames' => array_column($d['props'] ?? [], 'name'),
                'priceTiers' => $d['priceTiers'] ?? [],
                'customTitle' => $p->custom_title,
                'fixedPriceBdt' => $p->fixed_price_bdt,
                'markupPercent' => $p->markup_percent,
                'weightOverrideKg' => $p->weight_override_kg,
                'isFeatured' => $p->is_featured,
                'isHidden' => $p->is_hidden,
            ],
            'offline' => $this->products->offlineReason(),
        ]);
    }

    public function update(Request $request, string $id): RedirectResponse
    {
        $p = Product::query()->findOrFail((int) $id);
        $data = $request->validate([
            'customTitle' => ['nullable', 'string', 'max:500'],
            'fixedPriceBdt' => ['nullable', 'integer', 'min:1', 'max:10000000'],
            'markupPercent' => ['nullable', 'numeric', 'min:0', 'max:500'],
            'weightOverrideKg' => ['nullable', 'numeric', 'min:0', 'max:10000'],
            'isFeatured' => ['boolean'],
            'isHidden' => ['boolean'],
        ]);
        $p->update([
            'custom_title' => trim((string) ($data['customTitle'] ?? '')) ?: null,
            'fixed_price_bdt' => $data['fixedPriceBdt'] ?? null,
            'markup_percent' => $data['markupPercent'] ?? null,
            'weight_override_kg' => $data['weightOverrideKg'] ?? null,
            'is_featured' => (bool) ($data['isFeatured'] ?? false),
            'is_hidden' => (bool) ($data['isHidden'] ?? false),
        ]);

        return back()->with('success', 'Saved. The store shows the change now.');
    }

    /** Quick toggle from the products list. */
    public function flag(Request $request, string $id): RedirectResponse
    {
        $data = $request->validate(['field' => ['required', 'in:is_hidden,is_featured'], 'value' => ['required', 'boolean']]);
        Product::query()->whereKey((int) $id)->update([$data['field'] => (bool) $data['value']]);

        return back();
    }

    /** Remove all admin changes for a product (back to API data + store markup). */
    public function reset(string $id): RedirectResponse
    {
        Product::query()->whereKey((int) $id)->update(['custom_title' => null, 'fixed_price_bdt' => null, 'markup_percent' => null, 'weight_override_kg' => null]);

        return back()->with('success', 'Reset to automatic.');
    }

    /** Download the latest price/variants for one product now (1 API call). */
    public function refresh(string $id): RedirectResponse
    {
        if ($reason = $this->products->offlineReason()) {
            return back()->withErrors(['refresh' => "Can't refresh: {$reason}. The saved data is still used."]);
        }
        try {
            $d = $this->products->refresh($id);
        } catch (Throwable $e) {
            return back()->withErrors(['refresh' => 'API error: '.$e->getMessage()]);
        }

        return $d ? back()->with('success', 'Updated from 1688.') : back()->withErrors(['refresh' => 'This product no longer exists on 1688.']);
    }

    // ── price-change review ─────────────────────────────────────

    public function priceChanges(): Response
    {
        $cols = ['id', 'title', 'custom_title', 'main_image', 'price_cny', 'held_price_cny', 'fixed_price_bdt', 'markup_percent', 'price_changed_at'];
        $map = fn ($p) => [
            'id' => (string) $p->id,
            'title' => $p->custom_title ?: Text::cleanTitle($p->title),
            'mainImage' => $p->main_image,
            'priceCny' => (float) $p->price_cny,
            'heldPriceCny' => $p->held_price_cny !== null ? (float) $p->held_price_cny : null,
            'fixedPriceBdt' => $p->fixed_price_bdt !== null ? (int) $p->fixed_price_bdt : null,
            'markupPercent' => $p->markup_percent !== null ? (float) $p->markup_percent : null,
            'priceChangedAt' => $p->price_changed_at ? Carbon::parse($p->price_changed_at, 'UTC')->toIso8601String() : null,
        ];

        return Inertia::render('Admin/PriceChanges', [
            'pending' => DB::table('products')->where('price_change_pending', true)->orderByDesc('price_changed_at')->limit(200)->get($cols)->map($map)->all(),
            'kept' => DB::table('products')->where('price_change_pending', false)->whereNotNull('held_price_cny')
                ->orderByDesc('price_changed_at')->limit(100)->get($cols)->map($map)->all(),
        ]);
    }

    /** Use the new 1688 price from now on. */
    public function acceptPrice(string $id): RedirectResponse
    {
        Product::query()->whereKey((int) $id)->update(['held_price_cny' => null, 'prev_price_cny' => null, 'price_change_pending' => false]);

        return back()->with('success', 'New price accepted.');
    }

    /** Keep selling at the old (approved) price. Asked again only if 1688 changes the price again. */
    public function keepPrice(string $id): RedirectResponse
    {
        Product::query()->whereKey((int) $id)->update(['price_change_pending' => false]);

        return back()->with('success', 'Keeping the old price.');
    }

    public function acceptAllPrices(): RedirectResponse
    {
        $n = Product::query()->where('price_change_pending', true)
            ->update(['held_price_cny' => null, 'prev_price_cny' => null, 'price_change_pending' => false]);

        return back()->with('success', "{$n} new prices accepted.");
    }
}
