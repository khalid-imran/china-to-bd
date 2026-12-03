// All price maths lives here so the product page, cart and checkout always agree.
// The server re-runs these functions at checkout — prices sent by the browser are never trusted.
import type { PriceTier, ProductDetail, ProductSku } from "@/lib/products/types";

export interface PriceSettings {
  cnyRate: number; // 1 CNY = x BDT
  markupPercent: number;
}

/** CNY → BDT selling price, rounded up to the next whole taka. */
export function toBdt(cny: number, s: PriceSettings): number {
  return Math.ceil(cny * s.cnyRate * (1 + s.markupPercent / 100));
}

/**
 * Selling price of one unit, respecting per-product admin overrides:
 * a fixed ৳ price wins; otherwise the product's own markup (if set) or the store markup.
 */
export function saleBdt(
  cny: number,
  s: PriceSettings,
  p?: { fixedPriceBdt?: number | null; markupPercent?: number | null },
): number {
  if (p?.fixedPriceBdt && p.fixedPriceBdt > 0) return p.fixedPriceBdt;
  return toBdt(cny, p?.markupPercent != null ? { cnyRate: s.cnyRate, markupPercent: p.markupPercent } : s);
}

/** Price tier that applies for a total quantity (tiers sorted by minQty). */
export function tierFor(tiers: PriceTier[], totalQty: number): PriceTier | undefined {
  let match: PriceTier | undefined;
  for (const t of tiers) if (totalQty >= t.minQty) match = t;
  return match ?? tiers[0];
}

/**
 * Unit price in CNY. 1688 products are priced either by quantity tiers
 * (same price for every variant) or per SKU. `totalQty` = all variants of this product in the cart.
 */
export function unitCny(product: Pick<ProductDetail, "priceTiers" | "priceCny">, sku: ProductSku | undefined, totalQty: number): number {
  if (product.priceTiers.length > 1) return tierFor(product.priceTiers, totalQty)!.priceCny;
  return sku?.priceCny || product.priceTiers[0]?.priceCny || product.priceCny;
}

export function skuLabel(product: Pick<ProductDetail, "props">, sku: ProductSku | undefined): string {
  if (!sku) return "";
  return product.props
    .map((p) => {
      const v = p.values.find((x) => x.vid === sku.props[p.pid]);
      return v ? `${p.name}: ${v.name}` : null;
    })
    .filter(Boolean)
    .join(" / ");
}

export function skuImage(product: Pick<ProductDetail, "props" | "mainImage">, sku: ProductSku | undefined): string {
  if (sku) {
    for (const p of product.props) {
      const img = p.values.find((x) => x.vid === sku.props[p.pid])?.image;
      if (img) return img;
    }
  }
  return product.mainImage;
}

export function advanceFor(productTotal: number, advancePercent: number): number {
  return Math.ceil((productTotal * Math.min(100, Math.max(0, advancePercent))) / 100);
}

export function shippingChargeFor(weightKg: number, ratePerKg: number): number {
  return Math.ceil(Math.max(0, weightKg) * ratePerKg);
}
