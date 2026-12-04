<?php

namespace App\Support;

/**
 * All price maths. Mirrors resources/js/lib/pricing.js exactly, so the product page,
 * cart and checkout always agree. The server re-runs it at checkout — prices sent by
 * the browser are never trusted.
 */
final class Pricing
{
    /** CNY → BDT selling price, rounded up to the next whole taka. */
    public static function toBdt(float $cny, float $cnyRate, float $markupPercent): int
    {
        return (int) ceil($cny * $cnyRate * (1 + $markupPercent / 100));
    }

    /**
     * Selling price of one unit, respecting per-product admin overrides:
     * a fixed ৳ price wins; otherwise the product's own markup (if set) or the store markup.
     *
     * @param  array{cnyRate: float, markupPercent: float}  $s
     * @param  array<string, mixed>|null  $p  product with optional fixedPriceBdt / markupPercent
     */
    public static function saleBdt(float $cny, array $s, ?array $p = null): int
    {
        if (! empty($p['fixedPriceBdt']) && $p['fixedPriceBdt'] > 0) {
            return (int) $p['fixedPriceBdt'];
        }
        $markup = isset($p['markupPercent']) && $p['markupPercent'] !== null ? (float) $p['markupPercent'] : (float) $s['markupPercent'];

        return self::toBdt($cny, (float) $s['cnyRate'], $markup);
    }

    /** Price tier that applies for a total quantity (tiers sorted by minQty). */
    public static function tierFor(array $tiers, int $totalQty): ?array
    {
        $match = null;
        foreach ($tiers as $t) {
            if ($totalQty >= $t['minQty']) {
                $match = $t;
            }
        }

        return $match ?? ($tiers[0] ?? null);
    }

    /**
     * Unit price in CNY. 1688 products are priced either by quantity tiers (same price for
     * every variant) or per SKU. $totalQty = all variants of this product in the cart.
     */
    public static function unitCny(array $product, ?array $sku, int $totalQty): float
    {
        $tiers = $product['priceTiers'] ?? [];
        if (count($tiers) > 1) {
            return (float) self::tierFor($tiers, $totalQty)['priceCny'];
        }

        return (float) (($sku['priceCny'] ?? 0) ?: ($tiers[0]['priceCny'] ?? 0) ?: $product['priceCny']);
    }

    public static function skuLabel(array $product, ?array $sku): string
    {
        if (! $sku) {
            return '';
        }
        $parts = [];
        foreach ($product['props'] ?? [] as $p) {
            $vid = $sku['props'][$p['pid']] ?? null;
            foreach ($p['values'] as $v) {
                if ($v['vid'] === $vid) {
                    $parts[] = "{$p['name']}: {$v['name']}";
                    break;
                }
            }
        }

        return implode(' / ', $parts);
    }

    public static function skuImage(array $product, ?array $sku): string
    {
        if ($sku) {
            foreach ($product['props'] ?? [] as $p) {
                $vid = $sku['props'][$p['pid']] ?? null;
                foreach ($p['values'] as $v) {
                    if ($v['vid'] === $vid && ! empty($v['image'])) {
                        return $v['image'];
                    }
                }
            }
        }

        return $product['mainImage'];
    }

    public static function advanceFor(int $productTotal, int $advancePercent): int
    {
        return (int) ceil($productTotal * min(100, max(0, $advancePercent)) / 100);
    }

    public static function shippingChargeFor(float $weightKg, int $ratePerKg): int
    {
        return (int) ceil(max(0, $weightKg) * $ratePerKg);
    }
}
