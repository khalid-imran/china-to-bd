import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InfiniteProducts } from "@/components/InfiniteProducts";
import { PAGE_SIZE } from "@/lib/products/service";
import { cachedSearch, getCategoryBySlug, getSettings } from "@/lib/queries";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getCategoryBySlug((await params).slug);
  return { title: c ? c.name : "Category" };
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const [settings, result] = await Promise.all([getSettings(), cachedSearch(category.keyword, 1).catch(() => null)]);

  return (
    <div className="px-3 py-4 md:px-5">
      <h1 className="mb-3 flex items-center gap-2 text-xl font-bold">
        <span aria-hidden>{category.icon}</span>
        {category.name}
        {result ? <span className="text-sm font-normal text-muted">({result.total.toLocaleString()} products)</span> : null}
      </h1>
      {result && result.items.length ? (
        <InfiniteProducts
          key={slug}
          initial={result.items}
          hasMore={result.total > PAGE_SIZE}
          source={{ cat: slug }}
          pricing={{ cnyRate: settings.cnyRate, markupPercent: settings.markupPercent }}
        />
      ) : (
        <p className="rounded-lg bg-white p-6 text-center text-muted ring-1 ring-line">
          Products could not be loaded right now. Please try again in a minute.
        </p>
      )}
    </div>
  );
}
