"use client";

import Link from "next/link";
import { bdt } from "@/lib/format";
import { ProductImage } from "@/components/ProductImage";
import { useCart } from "./CartProvider";

export function CartView() {
  const cart = useCart();
  if (!cart.ready) return <div className="h-40 animate-pulse rounded-xl bg-white ring-1 ring-line" />;
  if (!cart.lines.length) {
    return (
      <div className="rounded-xl bg-white p-10 text-center ring-1 ring-line">
        <p className="text-4xl">🛒</p>
        <p className="mt-2 text-muted">Your cart is empty.</p>
        <Link href="/" className="mt-4 inline-block rounded-md bg-brand px-5 py-2 text-sm font-semibold text-white">
          Start shopping
        </Link>
      </div>
    );
  }

  const weight = cart.lines.reduce((a, l) => a + (l.weightKg ?? 0) * l.qty, 0);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <ul className="divide-y divide-line overflow-hidden rounded-xl bg-white ring-1 ring-line">
        {cart.lines.map((l) => (
          <li key={l.key} className="flex gap-3 p-3">
            <Link href={`/product/${l.productId}`} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-gray-100">
              <ProductImage src={l.image} alt={l.title} fill sizes="80px" className="object-cover" />
            </Link>
            <div className="min-w-0 flex-1">
              <Link href={`/product/${l.productId}`} className="line-clamp-2 text-sm hover:text-brand">
                {l.title}
              </Link>
              {l.skuLabel ? <p className="mt-0.5 text-xs text-muted">{l.skuLabel}</p> : null}
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <div className="flex items-center rounded-md ring-1 ring-line">
                  <button type="button" onClick={() => cart.setQty(l.key, l.qty - 1)} className="h-8 w-8" aria-label="Decrease">
                    −
                  </button>
                  <input
                    value={l.qty}
                    onChange={(e) => cart.setQty(l.key, Number(e.target.value.replace(/\D/g, "")) || 1)}
                    inputMode="numeric"
                    className="w-12 text-center text-sm tabular-nums outline-none"
                    aria-label="Quantity"
                  />
                  <button type="button" onClick={() => cart.setQty(l.key, l.qty + 1)} className="h-8 w-8 text-brand" aria-label="Increase">
                    +
                  </button>
                </div>
                <span className="text-sm text-muted">× {bdt(l.unitBdt)}</span>
                <span className="ml-auto font-semibold">{bdt(l.unitBdt * l.qty)}</span>
                <button type="button" onClick={() => cart.remove(l.key)} className="text-xs text-red-600 hover:underline">
                  Remove
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <aside className="h-fit space-y-3 rounded-xl bg-white p-4 ring-1 ring-line lg:sticky lg:top-20">
        <div className="flex justify-between text-sm">
          <span className="text-muted">Items</span>
          <span>{cart.count}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted">Shipping</span>
          <span>{cart.shipping === "AIR" ? "✈️ By Air" : "🚢 By Sea"}</span>
        </div>
        {weight > 0 ? (
          <div className="flex justify-between text-sm">
            <span className="text-muted">Est. weight</span>
            <span>≈ {weight.toFixed(2)} kg</span>
          </div>
        ) : null}
        <div className="flex justify-between border-t border-line pt-3 font-bold">
          <span>Product total</span>
          <span className="text-brand">{bdt(cart.subtotal)}</span>
        </div>
        <p className="text-xs text-muted">Final prices are confirmed at checkout. Shipping is charged by weight when the parcel arrives.</p>
        <Link href="/checkout" className="block rounded-md bg-brand py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-dark">
          Checkout
        </Link>
      </aside>
    </div>
  );
}
