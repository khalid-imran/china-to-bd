"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ProductDetail, ProductSku } from "@/lib/products/types";
import { saleBdt, skuImage, skuLabel, unitCny, type PriceSettings } from "@/lib/pricing";
import { bdt } from "@/lib/format";
import { ProductImage } from "@/components/ProductImage";
import { useCart, type CartLine } from "@/components/cart/CartProvider";

/** Only the fields the browser needs (keeps the RSC payload small). */
export type PurchaseProduct = Pick<
  ProductDetail,
  "id" | "title" | "mainImage" | "props" | "skus" | "priceTiers" | "priceCny" | "minOrderQty" | "weightKg" | "fixedPriceBdt" | "markupPercent"
>;

export interface PurchaseSettings extends PriceSettings {
  airRatePerKg: number;
  airRateSpecialPerKg: number;
  seaRatePerKg: number;
  seaRateSpecialPerKg: number;
  seaMinKg: number;
  advancePercent: number;
  shippingNotice: string;
}

type Qty = Record<string, number>; // sku key → qty

export function PurchasePanel({ product, settings }: { product: PurchaseProduct; settings: PurchaseSettings }) {
  const router = useRouter();
  const cart = useCart();
  const [qty, setQty] = useState<Qty>({});
  const [added, setAdded] = useState(false);

  // First prop (e.g. Color) is picked as a swatch; the second (e.g. Size) is listed as rows.
  const [primary, secondary] = product.props;
  const [primaryVid, setPrimaryVid] = useState(primary?.values[0]?.vid ?? "");

  const skuByKey = useMemo(() => {
    const m = new Map<string, ProductSku>();
    for (const s of product.skus) m.set(keyOf(s.props), s);
    return m;
  }, [product.skus]);

  function keyOf(props: Record<string, string>) {
    return product.props.map((p) => `${p.pid}:${props[p.pid] ?? ""}`).join("|");
  }

  // Rows shown in the table for the current primary selection.
  const rows = useMemo(() => {
    if (!product.props.length) return [{ key: "_", label: "Quantity", sku: product.skus[0] }];
    if (!secondary) {
      return primary.values.map((v) => {
        const sku = skuByKey.get(keyOf({ [primary.pid]: v.vid }));
        return { key: keyOf({ [primary.pid]: v.vid }), label: v.name, sku };
      });
    }
    return secondary.values.map((v) => {
      const props = { [primary.pid]: primaryVid, [secondary.pid]: v.vid };
      return { key: keyOf(props), label: v.name, sku: skuByKey.get(keyOf(props)) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [primaryVid, skuByKey]);

  const totalQty = Object.values(qty).reduce((a, b) => a + b, 0);
  const priceAt = (sku: ProductSku | undefined, n = Math.max(totalQty, 1)) => saleBdt(unitCny(product, sku, n), settings, product);

  const lines = Object.entries(qty)
    .filter(([, n]) => n > 0)
    .map(([key, n]) => {
      const sku = key === "_" ? product.skus[0] : skuByKey.get(key);
      return { key, n, sku, unit: priceAt(sku) };
    });
  const productTotal = lines.reduce((a, l) => a + l.unit * l.n, 0);
  const estWeight = (product.weightKg ?? 0) * totalQty;
  const belowMin = totalQty > 0 && totalQty < product.minOrderQty;
  const payNow = Math.ceil((productTotal * settings.advancePercent) / 100);

  function change(key: string, delta: number, stock?: number) {
    setAdded(false);
    setQty((q) => {
      const max = stock !== undefined && stock > 0 ? stock : 9999; // -1 = unknown stock
      const next = Math.max(0, Math.min(max, (q[key] ?? 0) + delta));
      return { ...q, [key]: next };
    });
  }

  function addToCart(goToCart: boolean) {
    if (!lines.length || belowMin) return;
    const cartLines: CartLine[] = lines.map((l) => ({
      key: `${product.id}:${l.sku?.id ?? ""}`,
      productId: product.id,
      skuId: l.sku?.id,
      title: product.title,
      image: skuImage(product, l.sku),
      skuLabel: skuLabel(product, l.sku),
      qty: l.n,
      unitBdt: l.unit,
      weightKg: product.weightKg,
    }));
    cart.addLines(cartLines);
    setQty({});
    setAdded(true);
    if (goToCart) router.push("/cart");
  }

  const air = cart.shipping === "AIR";
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      {/* ── variants ── */}
      <div className="space-y-4">
        {product.priceTiers.length > 1 && !product.fixedPriceBdt ? (
          <div className="grid grid-cols-3 overflow-hidden rounded-lg ring-1 ring-line">
            {product.priceTiers.slice(0, 3).map((t, i) => {
              const activeTier =
                totalQty >= t.minQty && (i === product.priceTiers.length - 1 || totalQty < product.priceTiers[i + 1].minQty);
              return (
                <div key={t.minQty} className={`p-3 text-center ${activeTier || (!totalQty && i === 0) ? "bg-brand-soft" : "bg-white"}`}>
                  <p className="text-lg font-bold text-brand">{bdt(saleBdt(t.priceCny, settings, product))}</p>
                  <p className="text-xs text-muted">{t.minQty}+ pcs</p>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-2xl font-extrabold text-brand">{bdt(priceAt(undefined, 1))}</p>
        )}

        {primary && secondary ? (
          <div>
            <p className="mb-2 text-sm">
              <span className="text-muted">{primary.name}:</span>{" "}
              <b>{primary.values.find((v) => v.vid === primaryVid)?.name}</b>
            </p>
            <div className="flex flex-wrap gap-2">
              {primary.values.map((v) => {
                const count = Object.entries(qty)
                  .filter(([k]) => k.includes(`${primary.pid}:${v.vid}|`))
                  .reduce((a, [, n]) => a + n, 0);
                return (
                  <button
                    key={v.vid}
                    type="button"
                    onClick={() => setPrimaryVid(v.vid)}
                    title={v.name}
                    className={`relative flex items-center gap-1.5 rounded-md bg-white p-1 pr-2 text-xs ring-2 ${
                      v.vid === primaryVid ? "ring-brand" : "ring-line hover:ring-gray-400"
                    }`}
                  >
                    {v.image ? (
                      <span className="relative h-10 w-10 overflow-hidden rounded">
                        <ProductImage src={v.image} alt={v.name} fill sizes="40px" className="object-cover" />
                      </span>
                    ) : (
                      <span className="px-1 py-2">{v.name}</span>
                    )}
                    {v.image ? <span className="max-w-20 truncate">{v.name}</span> : null}
                    {count > 0 ? (
                      <span className="absolute -top-2 -right-2 rounded-full bg-brand px-1.5 text-[10px] font-bold leading-4 text-white">{count}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="overflow-hidden rounded-lg ring-1 ring-line">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left text-xs uppercase text-muted">
              <tr>
                <th className="px-3 py-2 font-medium">{secondary?.name ?? primary?.name ?? "Item"}</th>
                <th className="px-3 py-2 font-medium">Price</th>
                <th className="px-3 py-2 text-right font-medium">Quantity</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line bg-white">
              {rows.map((r) => {
                const out = r.sku ? r.sku.stock === 0 : product.skus.length > 0 && r.key !== "_";
                const n = qty[r.key] ?? 0;
                return (
                  <tr key={r.key} className={out ? "opacity-50" : ""}>
                    <td className="px-3 py-2.5">{r.label}</td>
                    <td className="px-3 py-2.5 font-semibold">{bdt(priceAt(r.sku))}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-end gap-2">
                        {r.sku && r.sku.stock >= 0 ? <span className="hidden text-[11px] text-muted sm:inline">stock {r.sku.stock}</span> : null}
                        <div className="flex items-center rounded-md ring-1 ring-line">
                          <button type="button" disabled={out || n === 0} onClick={() => change(r.key, -1)} className="h-8 w-8 text-lg disabled:opacity-30" aria-label="Decrease">
                            −
                          </button>
                          <span className="w-9 text-center tabular-nums">{n}</span>
                          <button type="button" disabled={out} onClick={() => change(r.key, 1, r.sku?.stock)} className="h-8 w-8 text-lg text-brand disabled:opacity-30" aria-label="Increase">
                            +
                          </button>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {product.minOrderQty > 1 ? <p className="text-xs text-muted">Minimum order: {product.minOrderQty} pcs</p> : null}
      </div>

      {/* ── shipping & payment panel ── */}
      <aside className="h-fit space-y-3 rounded-lg bg-white p-4 ring-1 ring-line lg:sticky lg:top-20">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => cart.setShipping("AIR")}
            className={`rounded-lg p-2.5 text-left ring-2 ${air ? "ring-brand bg-brand-soft" : "ring-line"}`}
          >
            <p className="text-sm font-semibold">✈️ By Air</p>
            <p className="text-[11px] text-muted">
              ৳{settings.airRatePerKg}/৳{settings.airRateSpecialPerKg} per kg
            </p>
          </button>
          <button
            type="button"
            onClick={() => cart.setShipping("SEA")}
            className={`rounded-lg p-2.5 text-left ring-2 ${!air ? "ring-brand bg-brand-soft" : "ring-line"}`}
          >
            <p className="text-sm font-semibold">🚢 By Sea</p>
            <p className="text-[11px] text-muted">
              ৳{settings.seaRatePerKg}/৳{settings.seaRateSpecialPerKg} per kg · min {settings.seaMinKg}kg
            </p>
          </button>
        </div>

        <dl className="space-y-1.5 text-sm">
          <Row label="Quantity" value={String(totalQty)} />
          <Row label="Product price" value={bdt(productTotal)} />
          <Row label={`Pay now (${settings.advancePercent}%)`} value={bdt(payNow)} strong />
          <Row label="Pay on delivery" value={bdt(productTotal - payNow)} />
          <p className="text-right text-[11px] text-muted">+ China local delivery & shipping charge (by weight)</p>
        </dl>

        <div className="rounded-md bg-red-50 p-3 text-[13px] ring-1 ring-red-100">
          {product.weightKg ? <p className="mb-1 font-medium text-ink">Approx. weight: {product.weightKg} kg / pc{estWeight ? ` · total ≈ ${estWeight.toFixed(2)} kg` : ""}</p> : null}
          <p className="font-semibold text-brand">
            শিপিং চার্জ: ৳{air ? settings.airRatePerKg : settings.seaRatePerKg} / ৳{air ? settings.airRateSpecialPerKg : settings.seaRateSpecialPerKg} প্রতি কেজি
          </p>
          {settings.shippingNotice ? <p className="mt-1 leading-relaxed text-gray-700">{settings.shippingNotice}</p> : null}
        </div>

        {belowMin ? <p className="text-xs text-red-600">Select at least {product.minOrderQty} pcs in total.</p> : null}
        {added ? <p className="text-xs font-medium text-emerald-700">✓ Added to cart</p> : null}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!totalQty || belowMin}
            onClick={() => addToCart(false)}
            className="rounded-md bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40"
          >
            Add to cart
          </button>
          <button
            type="button"
            disabled={!totalQty || belowMin}
            onClick={() => addToCart(true)}
            className="rounded-md bg-ink py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-40"
          >
            Buy now
          </button>
        </div>
      </aside>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted">{label}</dt>
      <dd className={strong ? "font-bold text-brand" : "font-medium"}>{value}</dd>
    </div>
  );
}
