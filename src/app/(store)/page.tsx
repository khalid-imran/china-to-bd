import Link from "next/link";
import { Suspense } from "react";
import { CategorySection } from "@/components/CategorySection";
import { CategoryChips } from "@/components/layout/CategoryNav";
import { ProductImage } from "@/components/ProductImage";
import { bdt } from "@/lib/format";
import { saleBdt } from "@/lib/pricing";
import { cachedFeatured, cachedSearch, getCategories, getSettings } from "@/lib/queries";
import { GridSkeleton, ProductGrid } from "@/components/ProductCard";

const STEPS = [
  ["🔎", "Choose", "Find products or paste a 1688 link"],
  ["💳", "Pay", "Product price by bKash / Nagad"],
  ["🛒", "We buy", "Our China team buys & checks"],
  ["🚚", "Receive", "Pay shipping by weight on delivery"],
];

const PERKS = [
  ["🏭", "Factory prices", "Direct from 1688 wholesale suppliers"],
  ["✅", "Checked in China", "Received and weighed at our warehouse"],
  ["🔒", "Safe payment", "bKash, Nagad or cash on delivery"],
  ["📦", "All 64 districts", "Home delivery anywhere in Bangladesh"],
];

export default async function HomePage() {
  const [settings, categories] = await Promise.all([getSettings(), getCategories()]);
  const sections = categories.filter((c) => c.showOnHome);
  const picked = await cachedFeatured().catch(() => []);
  // Banner photos: admin's featured products, else the first homepage category (cached, no API call).
  const featured = (
    picked.length >= 3 ? picked : sections[0] ? ((await cachedSearch(sections[0].keyword, 1).catch(() => null))?.items ?? []) : []
  ).slice(0, 3);
  const wa = settings.whatsapp ? `https://wa.me/${settings.whatsapp.replace(/[^\d]/g, "").replace(/^0/, "880")}` : null;

  return (
    <>
      <CategoryChips />
      <div className="space-y-6 px-3 py-3 md:px-5 md:py-5">
        {/* Hero: pure CSS (no image) so it paints instantly */}
        <section className="grid gap-3 lg:grid-cols-[1fr_340px]">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand via-[#ec3b2f] to-[#ff7a45] p-5 text-white md:p-9">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/80">China → Bangladesh</p>
            <h1 className="mt-2 max-w-xl text-xl font-extrabold leading-tight sm:text-2xl md:text-[2.6rem] md:leading-[1.15]">
              চায়না থেকে পাইকারি দামে পণ্য, সরাসরি আপনার দরজায়
            </h1>
            <p className="mt-3 hidden max-w-lg text-sm text-white/90 sm:block md:text-base">
              Millions of products from 1688.com at factory prices. Pay the product price now — pay shipping when it arrives.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href="/how-to-order" className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-brand shadow-sm hover:bg-white/90">
                How to order
              </Link>
              {wa ? (
                <a href={wa} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-white/15 px-5 py-2.5 text-sm font-semibold ring-1 ring-white/40 hover:bg-white/25">
                  💬 WhatsApp {settings.whatsapp}
                </a>
              ) : null}
            </div>
            <dl className="mt-7 hidden max-w-xl grid-cols-3 gap-4 border-t border-white/25 pt-5 md:grid">
              {[
                ["৳" + settings.airRatePerKg, "per kg by air"],
                ["৳" + settings.seaRatePerKg, "per kg by sea"],
                [settings.advancePercent + "%", "pay at order"],
              ].map(([v, l]) => (
                <div key={l}>
                  <dt className="text-2xl font-extrabold">{v}</dt>
                  <dd className="text-xs text-white/80">{l}</dd>
                </div>
              ))}
            </dl>
            {featured.length === 3 ? (
              <div className="pointer-events-none absolute top-1/2 right-6 hidden h-[300px] w-[330px] -translate-y-1/2 xl:block" aria-hidden>
                {featured.map((p, i) => (
                  <div
                    key={p.id}
                    className={`absolute w-[150px] overflow-hidden rounded-xl bg-white p-1.5 shadow-xl ${
                      ["top-2 left-0 -rotate-6", "top-0 right-0 rotate-3 z-10", "bottom-0 left-20 -rotate-2 z-20"][i]
                    }`}
                  >
                    <div className="relative aspect-square overflow-hidden rounded-lg bg-gray-100">
                      <ProductImage src={p.mainImage} alt="" fill sizes="150px" className="object-cover" />
                    </div>
                    <p className="px-1 pt-1 text-sm font-bold text-brand">{bdt(saleBdt(p.priceCny, settings, p))}</p>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="pointer-events-none absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute right-28 -top-16 h-40 w-40 rounded-full bg-white/10" />
          </div>

          <aside className="hidden flex-col rounded-2xl bg-white p-5 ring-1 ring-line lg:flex">
            <p className="font-bold">How it works</p>
            <ol className="mt-3 space-y-3">
              {STEPS.map(([icon, title, text], i) => (
                <li key={title} className="flex gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-base">{icon}</span>
                  <span className="text-sm leading-tight">
                    <b className="block">
                      {i + 1}. {title}
                    </b>
                    <span className="text-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="my-4 grid grid-cols-2 gap-2 border-t border-line pt-4 text-center text-xs">
              <div className="rounded-lg bg-page p-2">
                <p className="font-semibold">✈️ By Air</p>
                <p className="text-muted">
                  ৳{settings.airRatePerKg}–{settings.airRateSpecialPerKg}/kg
                </p>
              </div>
              <div className="rounded-lg bg-page p-2">
                <p className="font-semibold">🚢 By Sea</p>
                <p className="text-muted">
                  ৳{settings.seaRatePerKg}–{settings.seaRateSpecialPerKg}/kg
                </p>
              </div>
            </div>
            <Link href="/account/orders" className="mt-auto block rounded-lg bg-ink py-2.5 text-center text-sm font-semibold text-white hover:bg-black">
              Track my order →
            </Link>
          </aside>
        </section>

        <section className="hidden grid-cols-4 gap-3 md:grid">
          {PERKS.map(([icon, title, text]) => (
            <div key={title} className="flex items-center gap-3 rounded-xl bg-white p-3.5 ring-1 ring-line">
              <span className="text-2xl" aria-hidden>
                {icon}
              </span>
              <span className="text-sm leading-tight">
                <b className="block">{title}</b>
                <span className="text-xs text-muted">{text}</span>
              </span>
            </div>
          ))}
        </section>

        {picked.length ? (
          <section>
            <h2 className="mb-2.5 flex items-center gap-2 border-l-4 border-brand pl-2.5 text-lg font-bold">⭐ Featured products</h2>
            <ProductGrid items={picked} pricing={settings} priorityCount={6} />
          </section>
        ) : null}

        {sections.map((c, i) => (
          <Suspense key={c.id} fallback={<GridSkeleton count={i === 0 ? 12 : 6} />}>
            <CategorySection category={c} eager={i === 0} />
          </Suspense>
        ))}
      </div>
    </>
  );
}
