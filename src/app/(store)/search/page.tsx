import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Pagination } from "@/components/Pagination";
import { InfiniteProducts } from "@/components/InfiniteProducts";
import { ProductGrid } from "@/components/ProductCard";
import { parseOfferId } from "@/lib/link-parser";
import { PAGE_SIZE, searchProducts } from "@/lib/products/service";
import { cachedSearch, getSettings } from "@/lib/queries";

type Props = { searchParams: Promise<{ q?: string; img?: string; page?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { q } = await searchParams;
  return { title: q ? `Search: ${q}` : "Search", robots: { index: false } };
}

const UPLOAD_NAME = /^[a-f0-9-]{36}\.(jpg|png|webp)$/;

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const img = sp.img && UPLOAD_NAME.test(sp.img) ? sp.img : "";
  const page = Math.max(1, Number(sp.page) || 1);

  const offerId = q ? parseOfferId(q) : null;
  if (offerId) redirect(`/product/${offerId}`);

  if (!q && !img) {
    return <p className="p-6 text-center text-muted">Type a product name, paste a 1688 link, or search by image.</p>;
  }

  const imageUrl = img ? `${process.env.SITE_URL}/api/uploads/${img}` : undefined;
  const [settings, result] = await Promise.all([
    getSettings(),
    (imageUrl ? searchProducts({ imageUrl }, page) : cachedSearch(q, page)).catch((err: Error) => {
      console.error("[search page]", err.message);
      return null;
    }),
  ]);

  const qs = (p: number) => (img ? `/search?img=${img}&page=${p}` : `/search?q=${encodeURIComponent(q)}&page=${p}`);

  return (
    <div className="px-3 py-4 md:px-5">
      <div className="mb-3 flex items-center gap-3">
        {img ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/uploads/${img}`} alt="Your image" className="h-14 w-14 rounded object-cover ring-1 ring-line" />
        ) : null}
        <h1 className="text-lg font-bold">
          {img ? "Similar products" : <>Results for “{q}”</>}
          {result ? <span className="ml-2 text-sm font-normal text-muted">{result.total.toLocaleString()} found</span> : null}
        </h1>
      </div>
      {!result ? (
        <p className="rounded-lg bg-white p-6 text-center text-muted ring-1 ring-line">Search is unavailable right now. Please try again.</p>
      ) : result.items.length === 0 ? (
        <p className="rounded-lg bg-white p-6 text-center text-muted ring-1 ring-line">No products found. Try different words.</p>
      ) : (
        img ? (
          <>
            <ProductGrid items={result.items} pricing={settings} priorityCount={5} />
            <Pagination page={page} total={result.total} pageSize={PAGE_SIZE} makeHref={qs} />
          </>
        ) : (
          <InfiniteProducts
            key={q}
            initial={result.items}
            hasMore={page === 1 && result.total > PAGE_SIZE}
            source={{ q }}
            pricing={{ cnyRate: settings.cnyRate, markupPercent: settings.markupPercent }}
          />
        )
      )}
    </div>
  );
}
