"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { loadMoreProducts } from "@/actions/catalog";
import type { PriceSettings } from "@/lib/pricing";
import type { ProductSummary } from "@/lib/products/types";
import { ProductCard } from "./ProductCard";

/**
 * Product grid that loads the next page when the visitor scrolls near the bottom.
 * First page is rendered on the server (fast first paint, SEO); later pages come
 * from a server action that reads MySQL or fetches + saves from the API.
 */
export function InfiniteProducts({
  initial,
  hasMore: initialHasMore,
  source,
  pricing,
}: {
  initial: ProductSummary[];
  hasMore: boolean;
  source: { q?: string; cat?: string };
  pricing: PriceSettings;
}) {
  const [items, setItems] = useState(initial);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [failed, setFailed] = useState(false);
  const [loading, start] = useTransition();
  const sentinel = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  const loadNext = useCallback(() => {
    if (busy.current || !hasMore) return;
    busy.current = true;
    setFailed(false);
    start(async () => {
      try {
        const next = page + 1;
        const res = await loadMoreProducts(source, next);
        setItems((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...res.items.filter((p) => !seen.has(p.id))];
        });
        setPage(next);
        setHasMore(res.hasMore);
      } catch {
        setFailed(true);
      } finally {
        busy.current = false;
      }
    });
  }, [hasMore, page, source]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasMore || failed) return;
    const io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadNext(), { rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loadNext, hasMore, failed]);

  return (
    <>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
        {items.map((p, i) => (
          <ProductCard key={p.id} product={p} pricing={pricing} priority={i < 5} />
        ))}
      </div>
      <div ref={sentinel} className="flex justify-center py-8 text-sm text-muted">
        {loading ? (
          <span className="flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" /> Loading more products…
          </span>
        ) : failed ? (
          <button type="button" onClick={loadNext} className="rounded-md bg-white px-4 py-2 ring-1 ring-line hover:ring-brand">
            Couldn&apos;t load more — try again
          </button>
        ) : hasMore ? (
          <button type="button" onClick={loadNext} className="rounded-md bg-white px-4 py-2 ring-1 ring-line hover:ring-brand">
            Load more
          </button>
        ) : items.length ? (
          <span>You&apos;ve seen all {items.length} products</span>
        ) : null}
      </div>
    </>
  );
}
