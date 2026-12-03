"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { getQuote, placeOrder } from "@/actions/orders";
import type { Quote } from "@/lib/checkout";
import { DISTRICTS } from "@/lib/districts";
import { bdt } from "@/lib/format";
import { ProductImage } from "@/components/ProductImage";
import { useCart } from "./CartProvider";

export function CheckoutForm({
  defaultName,
  advancePercent,
  rates,
  seaMinKg,
}: {
  defaultName: string;
  advancePercent: number;
  rates: { AIR: number; SEA: number };
  seaMinKg: number;
}) {
  const router = useRouter();
  const cart = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [loading, startLoading] = useTransition();
  const [placing, startPlacing] = useTransition();

  const payload = cart.lines.map((l) => ({ productId: l.productId, skuId: l.skuId, qty: l.qty }));
  const cartKey = JSON.stringify(payload);

  useEffect(() => {
    if (!cart.ready || !payload.length) return;
    startLoading(async () => setQuote(await getQuote(payload)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.ready, cartKey]);

  if (cart.ready && !cart.lines.length) {
    return (
      <p className="rounded-xl bg-white p-8 text-center text-muted ring-1 ring-line">
        Your cart is empty. <Link href="/" className="text-brand underline">Continue shopping</Link>
      </p>
    );
  }

  const advance = quote ? Math.ceil((quote.productTotal * advancePercent) / 100) : 0;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    const f = new FormData(e.currentTarget);
    const details = {
      name: f.get("name"),
      phone: f.get("phone"),
      district: f.get("district"),
      address: f.get("address"),
      note: f.get("note") || undefined,
      shipping: cart.shipping,
    };
    startPlacing(async () => {
      const res = await placeOrder(payload, details);
      if (res.ok) {
        cart.clear();
        router.replace(`/account/orders/${res.orderNo}?new=1`);
      } else {
        setError(res.error);
        if (res.quote) setQuote(res.quote);
      }
    });
  }

  const input = "w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15";
  return (
    <form onSubmit={onSubmit} className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        <section className="rounded-xl bg-white p-4 ring-1 ring-line">
          <h2 className="mb-3 font-semibold">Delivery details</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              Receiver name
              <input name="name" defaultValue={defaultName} required className={`${input} mt-1`} autoComplete="name" />
            </label>
            <label className="text-sm">
              Mobile number
              <input name="phone" required inputMode="tel" placeholder="01XXXXXXXXX" className={`${input} mt-1`} autoComplete="tel" />
            </label>
            <label className="text-sm">
              District
              <select name="district" required defaultValue="" className={`${input} mt-1`}>
                <option value="" disabled>
                  Select district
                </option>
                {DISTRICTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label className="text-sm sm:col-span-2">
              Full address
              <textarea name="address" required rows={2} placeholder="House, road, area, thana" className={`${input} mt-1`} autoComplete="street-address" />
            </label>
            <label className="text-sm sm:col-span-2">
              Note (optional)
              <input name="note" className={`${input} mt-1`} placeholder="Anything we should know" />
            </label>
          </div>
        </section>

        <section className="rounded-xl bg-white p-4 ring-1 ring-line">
          <h2 className="mb-3 font-semibold">Shipping method</h2>
          <div className="grid grid-cols-2 gap-2">
            {(["AIR", "SEA"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => cart.setShipping(m)}
                className={`rounded-lg p-3 text-left ring-2 ${cart.shipping === m ? "bg-brand-soft ring-brand" : "ring-line"}`}
              >
                <p className="font-semibold">{m === "AIR" ? "✈️ By Air · 7–14 days" : "🚢 By Sea · 30–45 days"}</p>
                <p className="text-xs text-muted">
                  from ৳{rates[m]}/kg{m === "SEA" ? ` · min ${seaMinKg} kg` : ""} — paid on delivery
                </p>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-white ring-1 ring-line">
          <h2 className="border-b border-line p-4 font-semibold">Items</h2>
          {loading && !quote ? <div className="m-4 h-24 animate-pulse rounded bg-gray-100" /> : null}
          <ul className="divide-y divide-line">
            {quote?.lines.map((l) => (
              <li key={`${l.productId}:${l.skuId ?? ""}`} className="flex gap-3 p-3">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded bg-gray-100">
                  <ProductImage src={l.image} alt="" fill sizes="56px" className="object-cover" />
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="line-clamp-1">{l.title}</p>
                  {l.skuLabel ? <p className="text-xs text-muted">{l.skuLabel}</p> : null}
                  <p className="text-xs text-muted">
                    {l.qty} × {bdt(l.unitBdt)}
                  </p>
                </div>
                <p className="text-sm font-semibold">{bdt(l.lineBdt)}</p>
              </li>
            ))}
          </ul>
          {quote?.problems.length ? (
            <div className="m-3 rounded-md bg-red-50 p-3 text-sm text-red-700">
              {quote.problems.map((p, i) => (
                <p key={i}>• {p.reason}</p>
              ))}
              <Link href="/cart" className="mt-1 inline-block font-semibold underline">
                Update cart
              </Link>
            </div>
          ) : null}
        </section>
      </div>

      <aside className="h-fit space-y-2.5 rounded-xl bg-white p-4 ring-1 ring-line lg:sticky lg:top-20">
        <h2 className="font-semibold">Payment summary</h2>
        <Line label="Product total" value={quote ? bdt(quote.productTotal) : "…"} />
        {quote?.estWeightKg ? <Line label="Est. weight" value={`≈ ${quote.estWeightKg} kg`} /> : null}
        <Line label={`Pay now (${advancePercent}%)`} value={quote ? bdt(advance) : "…"} strong />
        <Line label="Pay on delivery" value={quote ? `${bdt(quote.productTotal - advance)} + shipping` : "…"} />
        <p className="rounded-md bg-amber-50 p-2.5 text-xs text-amber-900">
          Shipping (৳{rates[cart.shipping]}/kg) and any China local delivery charge are added after your parcel is weighed at our China warehouse.
        </p>
        {error ? <p className="rounded-md bg-red-50 p-2.5 text-sm text-red-700">{error}</p> : null}
        <button
          type="submit"
          disabled={placing || loading || !quote || !quote.lines.length || quote.problems.length > 0}
          className="w-full rounded-md bg-brand py-3 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40"
        >
          {placing ? "Placing order…" : "Place order"}
        </button>
        <p className="text-center text-[11px] text-muted">You will pay with bKash / Nagad on the next page.</p>
      </aside>
    </form>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-2 text-sm">
      <span className="text-muted">{label}</span>
      <span className={strong ? "font-bold text-brand" : "font-medium"}>{value}</span>
    </div>
  );
}
