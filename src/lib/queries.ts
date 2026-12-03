// Cached reads used by pages. Two layers:
//  • unstable_cache  → shared across requests in the Next.js server (in-memory/data cache), cleared by tags
//  • React cache()   → de-duplicates calls within one request (layout + page asking for the same data)
import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, settings } from "@/db/schema";
import { getFeaturedProducts, searchProducts } from "@/lib/products/service";

export const TAGS = {
  settings: "settings",
  categories: "categories",
  search: "search",
  products: "products",
  product: (id: string) => `product:${id}`,
} as const;

export type StoreSettings = typeof settings.$inferSelect;

const loadSettings = unstable_cache(
  async (): Promise<StoreSettings> => {
    const [row] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
    if (row) return row;
    await db.insert(settings).values({ id: 1 }).onDuplicateKeyUpdate({ set: { id: 1 } });
    const [created] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
    return created;
  },
  ["settings:v1"],
  { tags: [TAGS.settings], revalidate: 3600 },
);
export const getSettings = cache(loadSettings);

const loadCategories = unstable_cache(
  async () =>
    db
      .select()
      .from(categories)
      .where(eq(categories.isActive, true))
      .orderBy(asc(categories.sortOrder), asc(categories.id)),
  ["categories:v1"],
  { tags: [TAGS.categories], revalidate: 3600 },
);
export const getCategories = cache(loadCategories);

export const getCategoryBySlug = cache(async (slug: string) => {
  const all = await getCategories();
  return all.find((c) => c.slug === slug) ?? null;
});

/** Search results, cached for 10 minutes in the Next.js server on top of the MySQL cache. */
export const cachedSearch = unstable_cache(
  async (keyword: string, page: number) => searchProducts({ keyword }, page),
  ["search:v5", process.env.PRODUCT_PROVIDER ?? "mock", process.env.PROVIDER_OFFLINE ?? ""],
  { tags: [TAGS.search, TAGS.products], revalidate: 600 },
);

/** Products the admin marked as featured (home page). */
export const cachedFeatured = unstable_cache(async () => getFeaturedProducts(12), ["featured:v1"], {
  tags: [TAGS.products],
  revalidate: 600,
});
