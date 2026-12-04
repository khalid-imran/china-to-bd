// All price maths. Mirrors app/Support/Pricing.php exactly so the product page, cart and
// checkout always agree. The server re-prices at checkout — browser prices are never trusted.

/** CNY → BDT selling price, rounded up to the next whole taka. */
export function toBdt(cny, s) {
    return Math.ceil(cny * s.cnyRate * (1 + s.markupPercent / 100));
}

/** Selling price of one unit: a fixed ৳ price wins; otherwise the product's own markup or the store markup. */
export function saleBdt(cny, s, p) {
    if (p?.fixedPriceBdt && p.fixedPriceBdt > 0) return p.fixedPriceBdt;
    return toBdt(cny, p?.markupPercent != null ? { cnyRate: s.cnyRate, markupPercent: p.markupPercent } : s);
}

/** Price tier that applies for a total quantity (tiers sorted by minQty). */
export function tierFor(tiers, totalQty) {
    let match;
    for (const t of tiers) if (totalQty >= t.minQty) match = t;
    return match ?? tiers[0];
}

/** Unit price in CNY: quantity tiers (same for every variant) or the SKU's own price. */
export function unitCny(product, sku, totalQty) {
    if (product.priceTiers.length > 1) return tierFor(product.priceTiers, totalQty).priceCny;
    return sku?.priceCny || product.priceTiers[0]?.priceCny || product.priceCny;
}

export function skuLabel(product, sku) {
    if (!sku) return '';
    return product.props
        .map((p) => {
            const v = p.values.find((x) => x.vid === sku.props?.[p.pid]);
            return v ? `${p.name}: ${v.name}` : null;
        })
        .filter(Boolean)
        .join(' / ');
}

export function skuImage(product, sku) {
    if (sku) {
        for (const p of product.props) {
            const img = p.values.find((x) => x.vid === sku.props?.[p.pid])?.image;
            if (img) return img;
        }
    }
    return product.mainImage;
}
