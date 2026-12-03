import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { refreshProductNow, resetProduct, saveProduct } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { ProductImage } from "@/components/ProductImage";
import { db } from "@/db";
import { products } from "@/db/schema";
import { bdt, cleanTitle, cny, formatDate } from "@/lib/format";
import { saleBdt, toBdt } from "@/lib/pricing";
import { offlineReason } from "@/lib/products/provider";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function AdminProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  if (!/^\d{6,16}$/.test(raw)) notFound();
  const [[p], settings] = await Promise.all([
    db.select().from(products).where(eq(products.id, Number(raw))).limit(1),
    getSettings(),
  ]);
  if (!p) notFound();

  const d = p.detail;
  const apiTitle = cleanTitle(p.title) || p.title;
  const sellCny = p.heldPriceCny ?? p.priceCny; // held = old approved price while a change is reviewed
  const autoPrice = toBdt(sellCny, settings);
  const current = saleBdt(sellCny, settings, p);
  const offline = offlineReason();
  const input = "mt-1 w-full rounded-md border border-line px-3 py-2 text-sm";

  return (
    <div className="max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/products" className="text-sm text-muted">
          ← Products
        </Link>
        <h1 className="text-xl font-bold">Edit product</h1>
        <span className="text-sm text-muted">#{p.id}</span>
        <span className="ml-auto flex gap-2">
          <Link href={`/product/${p.id}`} target="_blank" className="rounded-md px-3 py-2 text-sm ring-1 ring-line hover:ring-brand">
            View in store ↗
          </Link>
          <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="rounded-md px-3 py-2 text-sm ring-1 ring-line hover:ring-brand">
            Open on 1688 ↗
          </a>
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
        {/* ── what the API gave us ── */}
        <section className="h-fit space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-line">
          <div className="relative aspect-square overflow-hidden rounded-lg bg-gray-100">
            <ProductImage src={p.mainImage} alt="" fill sizes="300px" className="object-contain" />
          </div>
          <p className="font-medium">{apiTitle}</p>
          {p.titleOriginal ? <p className="text-xs text-muted">{p.titleOriginal}</p> : null}
          <dl className="divide-y divide-line">
            {[
              ["1688 price", cny(p.priceCny)],
              ["Sold on 1688", p.sold.toLocaleString()],
              ["Weight (API)", p.weightKg ? `${p.weightKg} kg` : "—"],
              ["Variants", d ? `${d.skus.length} SKUs · ${d.props.map((x) => x.name).join(", ") || "none"}` : "search data only"],
              ["Price tiers", d?.priceTiers.length ? d.priceTiers.map((t) => `${t.minQty}+ ${cny(t.priceCny)}`).join(" · ") : "—"],
              ["Supplier", p.vendorName || "—"],
              ["Details updated", p.detailFetchedAt ? formatDate(p.detailFetchedAt) : "never"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-1.5">
                <dt className="shrink-0 text-muted">{k}</dt>
                <dd className="text-right">{v}</dd>
              </div>
            ))}
          </dl>
          <ActionForm action={refreshProductNow} submitLabel="⟳ Refresh from 1688 (1 API call)" className="space-y-2">
            <input type="hidden" name="id" value={p.id} />
            {offline ? <p className="rounded bg-amber-50 p-2 text-xs text-amber-900">API is offline: {offline}. Saved data is used.</p> : null}
          </ActionForm>
        </section>

        {/* ── admin overrides ── */}
        <section className="rounded-xl bg-white p-4 ring-1 ring-line">
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-brand-soft p-3">
            <div>
              <p className="text-xs text-muted">Customers pay (1 pc)</p>
              <p className="text-2xl font-extrabold text-brand">{bdt(current)}</p>
            </div>
            <p className="text-xs text-muted">
              Automatic price: {bdt(autoPrice)} = {cny(sellCny)} × ৳{settings.cnyRate} + {settings.markupPercent}% store markup
            </p>
          </div>
          {p.heldPriceCny != null ? (
            <p className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
              1688 price changed to <b>{cny(p.priceCny)}</b>; customers still pay based on <b>{cny(p.heldPriceCny)}</b>
              {p.priceChangePending ? " until you decide. " : " (you chose to keep the old price). "}
              <Link href="/admin/price-changes" className="font-semibold underline">
                Review price changes
              </Link>
            </p>
          ) : null}

          <ActionForm action={saveProduct} submitLabel="Save changes" className="space-y-4">
            <input type="hidden" name="id" value={p.id} />
            <label className="block text-sm">
              Title shown to customers
              <input name="customTitle" defaultValue={p.customTitle ?? ""} placeholder={apiTitle} className={input} />
              <span className="text-xs text-muted">Leave empty to use the 1688 title.</span>
            </label>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-sm">
                Fixed price ৳ (per pc)
                <input name="fixedPriceBdt" type="number" min="1" defaultValue={p.fixedPriceBdt ?? ""} placeholder={String(autoPrice)} className={input} />
                <span className="text-xs text-muted">Same price for every variant. Empty = automatic.</span>
              </label>
              <label className="text-sm">
                Markup % for this product
                <input name="markupPercent" type="number" step="0.01" min="0" defaultValue={p.markupPercent ?? ""} placeholder={String(settings.markupPercent)} className={input} />
                <span className="text-xs text-muted">Empty = store markup ({settings.markupPercent}%).</span>
              </label>
              <label className="text-sm">
                Weight kg (per pc)
                <input name="weightOverrideKg" type="number" step="0.001" min="0" defaultValue={p.weightOverrideKg ?? ""} placeholder={p.weightKg ? String(p.weightKg) : ""} className={input} />
                <span className="text-xs text-muted">Used for the shipping estimate.</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-6 text-sm">
              <label className="flex items-center gap-2">
                <input type="checkbox" name="isFeatured" defaultChecked={p.isFeatured} /> ⭐ Show in “Featured” on the home page
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" name="isHidden" defaultChecked={p.isHidden} /> 🚫 Hide from the store
              </label>
            </div>
            <p className="text-xs text-muted">Your changes are kept when the product is refreshed from 1688.</p>
          </ActionForm>

          <form action={resetProduct.bind(null, p.id)} className="mt-4 border-t border-line pt-4">
            <button className="text-sm text-red-600 hover:underline">Reset title, price and weight to automatic</button>
          </form>
        </section>
      </div>
    </div>
  );
}
