import Link from "next/link";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { acceptAllPriceChanges, acceptPriceChange, keepOldPrice } from "@/actions/admin";
import { ProductImage } from "@/components/ProductImage";
import { db } from "@/db";
import { products } from "@/db/schema";
import { bdt, cleanTitle, cny, formatDate } from "@/lib/format";
import { saleBdt } from "@/lib/pricing";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

const cols = {
  id: products.id,
  title: products.title,
  customTitle: products.customTitle,
  mainImage: products.mainImage,
  priceCny: products.priceCny,
  heldPriceCny: products.heldPriceCny,
  fixedPriceBdt: products.fixedPriceBdt,
  markupPercent: products.markupPercent,
  priceChangedAt: products.priceChangedAt,
};

export default async function PriceChangesPage() {
  const [settings, pending, kept] = await Promise.all([
    getSettings(),
    db.select(cols).from(products).where(eq(products.priceChangePending, true)).orderBy(desc(products.priceChangedAt)).limit(200),
    db
      .select(cols)
      .from(products)
      .where(and(eq(products.priceChangePending, false), isNotNull(products.heldPriceCny)))
      .orderBy(desc(products.priceChangedAt))
      .limit(100),
  ]);

  return (
    <div className="max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-bold">Price changes</h1>
          <p className="text-sm text-muted">
            When 1688 changes a price, customers keep paying the <b>old price</b> until you decide here.
          </p>
        </div>
        {pending.length > 1 ? (
          <form action={acceptAllPriceChanges} className="ml-auto">
            <button className="rounded-md bg-ink px-3 py-2 text-sm font-semibold text-white">Accept all new prices ({pending.length})</button>
          </form>
        ) : null}
      </div>

      <section className="overflow-hidden rounded-xl bg-white ring-1 ring-line">
        <h2 className="border-b border-line p-4 font-semibold">Waiting for your decision ({pending.length})</h2>
        {pending.length === 0 ? <p className="p-6 text-center text-sm text-muted">✓ No price changes to review.</p> : null}
        <ul className="divide-y divide-line">
          {pending.map((p) => {
            const oldCny = Number(p.heldPriceCny ?? p.priceCny);
            const newCny = Number(p.priceCny);
            const diff = ((newCny - oldCny) / oldCny) * 100;
            const up = diff > 0;
            return (
              <li key={p.id} className="flex flex-wrap items-center gap-4 p-4">
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded bg-gray-100">
                  <ProductImage src={p.mainImage} alt="" fill sizes="56px" className="object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/products/${p.id}`} className="line-clamp-1 font-medium hover:text-brand">
                    {p.customTitle || cleanTitle(p.title)}
                  </Link>
                  <p className="text-xs text-muted">
                    #{p.id} · changed {p.priceChangedAt ? formatDate(p.priceChangedAt) : ""}
                  </p>
                </div>
                <div className="text-sm">
                  <p>
                    <span className="text-muted line-through">{cny(oldCny)}</span> → <b>{cny(newCny)}</b>{" "}
                    <span className={`rounded px-1.5 text-xs font-semibold ${up ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
                      {up ? "▲" : "▼"} {Math.abs(diff).toFixed(1)}%
                    </span>
                  </p>
                  <p className="text-xs text-muted">
                    Customer price {bdt(saleBdt(oldCny, settings, p))} → {bdt(saleBdt(newCny, settings, p))}
                    {p.fixedPriceBdt ? " (fixed price set — unchanged)" : ""}
                  </p>
                </div>
                <div className="flex gap-2">
                  <form action={acceptPriceChange.bind(null, p.id)}>
                    <button className="rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-white">Accept new price</button>
                  </form>
                  <form action={keepOldPrice.bind(null, p.id)}>
                    <button className="rounded-md px-3 py-1.5 text-xs font-semibold ring-1 ring-line hover:ring-brand">Keep old price</button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {kept.length ? (
        <section className="overflow-hidden rounded-xl bg-white ring-1 ring-line">
          <h2 className="border-b border-line p-4 font-semibold">Kept at old price ({kept.length})</h2>
          <ul className="divide-y divide-line text-sm">
            {kept.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <Link href={`/admin/products/${p.id}`} className="line-clamp-1 min-w-0 flex-1 hover:text-brand">
                  {p.customTitle || cleanTitle(p.title)}
                </Link>
                <span className="text-muted">
                  selling at {cny(Number(p.heldPriceCny))} · 1688 now {cny(Number(p.priceCny))}
                </span>
                <form action={acceptPriceChange.bind(null, p.id)}>
                  <button className="rounded-md px-2.5 py-1 text-xs ring-1 ring-line hover:ring-brand">Use 1688 price</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
