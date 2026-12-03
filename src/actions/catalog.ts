"use server";

import type { ProductSummary } from "@/lib/products/types";
import { PAGE_SIZE } from "@/lib/products/service";
import { cachedSearch, getCategoryBySlug } from "@/lib/queries";

export interface MorePage {
  items: ProductSummary[];
  hasMore: boolean;
}

/**
 * Next page for infinite scroll. Served from MySQL when saved; otherwise fetched
 * from the API once and saved (so the next visitor gets it from the database).
 */
export async function loadMoreProducts(source: { q?: string; cat?: string }, page: number): Promise<MorePage> {
  const p = Math.floor(Number(page));
  if (!Number.isFinite(p) || p < 2 || p > 50) return { items: [], hasMore: false };

  let keyword = "";
  if (source.cat) keyword = (await getCategoryBySlug(String(source.cat).slice(0, 120)))?.keyword ?? "";
  else if (source.q) keyword = String(source.q).trim().slice(0, 200);
  if (!keyword) return { items: [], hasMore: false };

  try {
    const r = await cachedSearch(keyword, p);
    return { items: r.items, hasMore: r.items.length > 0 && p * PAGE_SIZE < r.total && p < 50 };
  } catch {
    return { items: [], hasMore: false };
  }
}
