import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { Gallery } from "@/components/product/Gallery";
import { PurchasePanel, type PurchaseProduct, type PurchaseSettings } from "@/components/product/PurchasePanel";
import { compactNumber } from "@/lib/format";
import { getProductDetail, refreshProduct } from "@/lib/products/service";
import { getSettings } from "@/lib/queries";

type Props = { params: Promise<{ id: string }> };

// generateMetadata and the page share one DB read per request.
const load = cache(async (id: string) => getProductDetail(id).catch(() => null));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await load((await params).id);
  if (!r) return { title: "Product not found" };
  return { title: r.product.title.slice(0, 70), openGraph: { images: [r.product.mainImage] } };
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params;
  const [result, settings] = await Promise.all([load(id), getSettings()]);
  if (!result) notFound();
  const p = result.product;
  // 1688 sometimes returns an encoded seller id instead of a shop name — don't show that to customers.
  const supplierName = p.vendorName && !/^[A-Za-z0-9_-]{16,}$/.test(p.vendorName) ? p.vendorName : "1688 verified supplier";

  // Stale-while-revalidate: show cached data now, refresh from the API after the response is sent.
  if (result.stale) {
    after(async () => {
      try {
        await refreshProduct(id);
      } catch (err) {
        console.error("[product] background refresh failed", id, (err as Error).message);
      }
    });
  }

  const purchase: PurchaseProduct = {
    id: p.id,
    title: p.title,
    mainImage: p.mainImage,
    props: p.props,
    skus: p.skus,
    priceTiers: p.priceTiers,
    priceCny: p.priceCny,
    minOrderQty: p.minOrderQty,
    weightKg: p.weightKg,
    fixedPriceBdt: p.fixedPriceBdt,
    markupPercent: p.markupPercent,
  };
  const purchaseSettings: PurchaseSettings = {
    cnyRate: settings.cnyRate,
    markupPercent: settings.markupPercent,
    airRatePerKg: settings.airRatePerKg,
    airRateSpecialPerKg: settings.airRateSpecialPerKg,
    seaRatePerKg: settings.seaRatePerKg,
    seaRateSpecialPerKg: settings.seaRateSpecialPerKg,
    seaMinKg: settings.seaMinKg,
    advancePercent: settings.advancePercent,
    shippingNotice: settings.shippingNotice ?? "",
  };

  return (
    <div className="space-y-4 px-3 py-4 md:px-5">
      <div className="rounded-xl bg-white p-3 ring-1 ring-line md:p-5">
        <h1 className="text-base font-semibold leading-snug md:text-lg">{p.title}</h1>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
          {p.sold ? <span className="rounded bg-brand-soft px-2 py-0.5 font-semibold text-brand">{compactNumber(p.sold)} sold</span> : null}
          {p.vendorScore ? <span>Seller level {p.vendorScore}</span> : null}
          <span>Item #{p.id}</span>
        </div>
        {p.partial ? (
          <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
            Colour/size options for this item will be confirmed by our team after you order. Add a note at checkout if you need a specific variant.
          </p>
        ) : null}
        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
          <Gallery images={p.images} title={p.title} />
          <PurchasePanel product={purchase} settings={purchaseSettings} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="space-y-4">
          <section className="rounded-xl bg-white p-4 ring-1 ring-line">
            <h2 className="mb-3 font-semibold">Supplier</h2>
            <p className="flex items-center gap-2 text-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft">🏭</span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{supplierName}</span>
                <span className="text-xs text-muted">Ships from China{p.vendorScore ? ` · level ${p.vendorScore}` : ""}</span>
              </span>
            </p>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
              <div className="rounded-lg bg-page p-2">
                <dt className="text-muted">Min. order</dt>
                <dd className="font-semibold">{p.minOrderQty} pc{p.minOrderQty > 1 ? "s" : ""}</dd>
              </div>
              <div className="rounded-lg bg-page p-2">
                <dt className="text-muted">Est. weight</dt>
                <dd className="font-semibold">{p.weightKg ? `${p.weightKg} kg` : "—"}</dd>
              </div>
            </dl>
          </section>
          <section className="rounded-xl bg-white p-4 text-sm ring-1 ring-line">
            <h2 className="mb-2 font-semibold">Shipping & payment</h2>
            <dl className="divide-y divide-line">
              {[
                ["Pay at order", `${settings.advancePercent}% of product price`],
                ["✈️ By air (7–14 days)", `৳${settings.airRatePerKg} / ৳${settings.airRateSpecialPerKg} per kg`],
                ["🚢 By sea (30–45 days)", `৳${settings.seaRatePerKg} / ৳${settings.seaRateSpecialPerKg} per kg`],
                ["Shipping paid", "on delivery, by real weight"],
                ["Payment", "bKash · Nagad · Cash"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 py-1.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-xl bg-white p-4 ring-1 ring-line">
            <h2 className="mb-3 font-semibold">How your order works</h2>
            <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                ["💳", "Pay product price", "Order and pay with bKash or Nagad."],
                ["🛒", "We buy in China", "Our team orders from this supplier."],
                ["⚖️", "Checked & weighed", "At our China warehouse, then shipped."],
                ["🚚", "Pay & receive", "Pay shipping by weight at delivery."],
              ].map(([icon, title, text], i) => (
                <li key={title} className="rounded-lg bg-page p-3 text-sm">
                  <span className="text-xl">{icon}</span>
                  <b className="mt-1 block">
                    {i + 1}. {title}
                  </b>
                  <span className="text-xs text-muted">{text}</span>
                </li>
              ))}
            </ol>
          </section>
          {p.specs.length ? (
            <section className="rounded-xl bg-white p-4 ring-1 ring-line">
              <h2 className="mb-3 font-semibold">Specifications</h2>
              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                {p.specs.map((s, i) => (
                  <div key={i} className="flex gap-2 border-b border-line pb-2">
                    <dt className="w-32 shrink-0 text-muted">{s.name}</dt>
                    <dd>{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
