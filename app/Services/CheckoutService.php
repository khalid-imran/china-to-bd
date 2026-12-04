<?php

namespace App\Services;

use App\Services\Products\ProductService;
use App\Support\Pricing;

/**
 * Server-side pricing of a cart. Used both to show the checkout summary and to create the
 * order, so the customer always pays exactly what they were shown.
 */
class CheckoutService
{
    public function __construct(private readonly ProductService $products) {}

    /**
     * Keep only well-formed lines from what the browser sent.
     *
     * @return array<int, array{productId: string, skuId: ?string, qty: int}>
     */
    public static function sanitizeCart(mixed $input): array
    {
        if (! is_array($input)) {
            return [];
        }
        $out = [];
        foreach (array_slice(array_values($input), 0, 100) as $l) {
            if (! is_array($l)) {
                continue;
            }
            $productId = (string) ($l['productId'] ?? '');
            $skuId = isset($l['skuId']) && $l['skuId'] !== '' && $l['skuId'] !== null ? mb_substr((string) $l['skuId'], 0, 64) : null;
            $qty = (int) floor((float) ($l['qty'] ?? 0));
            if (preg_match('/^\d{6,16}$/', $productId) && $qty > 0 && $qty <= 9999) {
                $out[] = ['productId' => $productId, 'skuId' => $skuId, 'qty' => $qty];
            }
        }

        return $out;
    }

    /**
     * @param  array<int, array{productId: string, skuId: ?string, qty: int}>  $cart
     * @param  array{cnyRate: float, markupPercent: float}  $pricing
     * @return array{lines: array, problems: array, productTotal: int, estWeightKg: float}
     */
    public function quote(array $cart, array $pricing, int $maxAgeSeconds = 3600): array
    {
        $products = $this->products->freshProducts(array_column($cart, 'productId'), $maxAgeSeconds);

        // Tier prices depend on the total quantity of each product across all its variants.
        $qtyByProduct = [];
        foreach ($cart as $l) {
            $qtyByProduct[$l['productId']] = ($qtyByProduct[$l['productId']] ?? 0) + $l['qty'];
        }

        $lines = [];
        $problems = [];
        foreach ($cart as $l) {
            $p = $products[$l['productId']] ?? null;
            if (! $p) {
                $problems[] = $l + ['reason' => 'This product is no longer available.'];

                continue;
            }
            $sku = null;
            if ($l['skuId']) {
                foreach ($p['skus'] as $s) {
                    if ((string) $s['id'] === $l['skuId']) {
                        $sku = $s;
                        break;
                    }
                }
                if (! $sku) {
                    $problems[] = $l + ['reason' => 'This variant is no longer available.'];

                    continue;
                }
            } elseif (count($p['skus']) === 1) {
                $sku = $p['skus'][0];
            }
            if ($sku && $sku['stock'] >= 0 && $sku['stock'] < $l['qty']) {
                $label = Pricing::skuLabel($p, $sku) ?: 'this item';
                $problems[] = $l + ['reason' => "Only {$sku['stock']} left in stock for {$label}."];

                continue;
            }
            $total = $qtyByProduct[$l['productId']] ?? $l['qty'];
            if ($total < $p['minOrderQty']) {
                $problems[] = $l + ['reason' => "Minimum order for this product is {$p['minOrderQty']} pcs."];

                continue;
            }
            $cny = Pricing::unitCny($p, $sku, $total);
            $unit = Pricing::saleBdt($cny, $pricing, $p);
            $lines[] = [
                'productId' => (string) $p['id'],
                'skuId' => $sku ? (string) $sku['id'] : null,
                'title' => $p['title'],
                'image' => Pricing::skuImage($p, $sku),
                'skuLabel' => Pricing::skuLabel($p, $sku),
                'qty' => $l['qty'],
                'unitCny' => $cny,
                'unitBdt' => $unit,
                'lineBdt' => $unit * $l['qty'],
                'sourceUrl' => $p['sourceUrl'],
                'vendorId' => $p['vendorId'] ?? null,
                'vendorName' => $p['vendorName'] ?? null,
                'weightKg' => $p['weightKg'] ?? null,
            ];
        }

        return [
            'lines' => $lines,
            'problems' => $problems,
            'productTotal' => array_sum(array_column($lines, 'lineBdt')),
            'estWeightKg' => round(array_sum(array_map(fn ($l) => ($l['weightKg'] ?? 0) * $l['qty'], $lines)), 2),
        ];
    }
}
