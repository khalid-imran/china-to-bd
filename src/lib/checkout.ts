// Server-side pricing of a cart. Used both to show the checkout summary and to create the order,
// so the customer always pays exactly what they were shown.
import type { ProductDetail } from "@/lib/products/types";
import { getFreshProducts } from "@/lib/products/service";
import { saleBdt, skuImage, skuLabel, unitCny, type PriceSettings } from "@/lib/pricing";

export interface CartInputLine {
  productId: string;
  skuId?: string;
  qty: number;
}

export interface PricedLine {
  productId: string;
  skuId?: string;
  title: string;
  image: string;
  skuLabel: string;
  qty: number;
  unitCny: number;
  unitBdt: number;
  lineBdt: number;
  sourceUrl: string;
  vendorId?: string;
  vendorName?: string;
  weightKg?: number;
}

export interface Quote {
  lines: PricedLine[];
  problems: { productId: string; skuId?: string; reason: string }[];
  productTotal: number;
  estWeightKg: number;
}

export function sanitizeCart(input: unknown): CartInputLine[] {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, 100)
    .map((l) => ({
      productId: String((l as CartInputLine)?.productId ?? ""),
      skuId: (l as CartInputLine)?.skuId ? String((l as CartInputLine).skuId).slice(0, 64) : undefined,
      qty: Math.floor(Number((l as CartInputLine)?.qty)),
    }))
    .filter((l) => /^\d{6,16}$/.test(l.productId) && l.qty > 0 && l.qty <= 9999);
}

export async function quoteCart(cart: CartInputLine[], pricing: PriceSettings, maxAgeMs?: number): Promise<Quote> {
  const products = await getFreshProducts(
    cart.map((l) => l.productId),
    maxAgeMs,
  );

  // Tier prices depend on the total quantity of each product across all its variants.
  const qtyByProduct = new Map<string, number>();
  for (const l of cart) qtyByProduct.set(l.productId, (qtyByProduct.get(l.productId) ?? 0) + l.qty);

  const lines: PricedLine[] = [];
  const problems: Quote["problems"] = [];
  for (const l of cart) {
    const p: ProductDetail | undefined = products.get(l.productId);
    if (!p) {
      problems.push({ ...l, reason: "This product is no longer available." });
      continue;
    }
    const sku = l.skuId ? p.skus.find((s) => s.id === l.skuId) : p.skus.length === 1 ? p.skus[0] : undefined;
    if (l.skuId && !sku) {
      problems.push({ ...l, reason: "This variant is no longer available." });
      continue;
    }
    if (sku && sku.stock >= 0 && sku.stock < l.qty) {
      problems.push({ ...l, reason: `Only ${sku.stock} left in stock for ${skuLabel(p, sku) || "this item"}.` });
      continue;
    }
    const total = qtyByProduct.get(l.productId) ?? l.qty;
    if (total < p.minOrderQty) {
      problems.push({ ...l, reason: `Minimum order for this product is ${p.minOrderQty} pcs.` });
      continue;
    }
    const cny = unitCny(p, sku, total);
    const unit = saleBdt(cny, pricing, p);
    lines.push({
      productId: p.id,
      skuId: sku?.id,
      title: p.title,
      image: skuImage(p, sku),
      skuLabel: skuLabel(p, sku),
      qty: l.qty,
      unitCny: cny,
      unitBdt: unit,
      lineBdt: unit * l.qty,
      sourceUrl: p.sourceUrl,
      vendorId: p.vendorId,
      vendorName: p.vendorName,
      weightKg: p.weightKg,
    });
  }

  return {
    lines,
    problems,
    productTotal: lines.reduce((a, l) => a + l.lineBdt, 0),
    estWeightKg: Math.round(lines.reduce((a, l) => a + (l.weightKg ?? 0) * l.qty, 0) * 100) / 100,
  };
}
