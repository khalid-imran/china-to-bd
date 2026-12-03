// Product cache layer: the API provider is only called when our own database
// doesn't already have fresh data. Pages read from MySQL; the API is the fallback.
// This file has no Next.js imports so CLI scripts (npm run sync) can use it too.
import { createHash } from "node:crypto";
import { and, count, desc, eq, inArray, like, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { products, searchCache } from "@/db/schema";
import { getProvider, isOffline } from "./provider";
import type { ProductDetail, ProductSummary } from "./types";
import { MAP_VERSION, sourceUrlFor } from "./types";
import { cleanTitle } from "@/lib/format";

export const PAGE_SIZE = 40;
const PRODUCT_TTL_MS = Number(process.env.PRODUCT_TTL_SECONDS ?? 86_400) * 1000;
const SEARCH_TTL_MS = Number(process.env.SEARCH_TTL_SECONDS ?? 21_600) * 1000;

const isOfferId = (id: string) => /^\d{6,16}$/.test(id);

// ── row ⇄ type mapping ───────────────────────────────────────

type ProductRow = typeof products.$inferSelect;
type ProductInsert = typeof products.$inferInsert;

type SummaryRow = Pick<
  ProductRow,
  | "id" | "title" | "titleOriginal" | "mainImage" | "priceCny" | "sold" | "vendorId" | "vendorName" | "sourceUrl"
  | "weightKg" | "minOrderQty" | "customTitle" | "fixedPriceBdt" | "markupPercent" | "weightOverrideKg" | "isFeatured"
  | "heldPriceCny"
>;
type Overrides = Pick<ProductRow, "customTitle" | "fixedPriceBdt" | "markupPercent" | "weightOverrideKg" | "isFeatured" | "heldPriceCny">;

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Admin overrides win over API data (title, price, weight).
 * While a price change waits for review, every price (tiers, variants) is scaled back to
 * the last approved price, so customers keep paying what the admin approved.
 */
function applyOverrides<T extends ProductSummary>(p: T, o: Overrides): T {
  let priced: T = p;
  const held = o.heldPriceCny != null ? Number(o.heldPriceCny) : null;
  if (held && p.priceCny > 0 && Math.abs(held - p.priceCny) >= 0.01) {
    const f = held / p.priceCny;
    priced = { ...p, priceCny: held };
    const d = priced as unknown as Partial<ProductDetail>;
    if (d.priceTiers) d.priceTiers = d.priceTiers.map((t) => ({ ...t, priceCny: round2(t.priceCny * f) }));
    if (d.skus) d.skus = d.skus.map((sku) => ({ ...sku, priceCny: round2(sku.priceCny * f) }));
  }
  return {
    ...priced,
    title: o.customTitle?.trim() || p.title,
    weightKg: o.weightOverrideKg != null ? Number(o.weightOverrideKg) : p.weightKg,
    fixedPriceBdt: o.fixedPriceBdt ?? undefined,
    markupPercent: o.markupPercent != null ? Number(o.markupPercent) : undefined,
    isFeatured: o.isFeatured || undefined,
  };
}

export function rowToSummary(r: SummaryRow): ProductSummary {
  return applyOverrides({
    id: String(r.id),
    title: cleanTitle(r.title) || r.title,
    titleOriginal: r.titleOriginal ?? undefined,
    mainImage: r.mainImage,
    priceCny: Number(r.priceCny),
    sold: r.sold,
    vendorId: r.vendorId ?? undefined,
    vendorName: r.vendorName ?? undefined,
    sourceUrl: r.sourceUrl || sourceUrlFor(String(r.id)),
    weightKg: r.weightKg == null ? undefined : Number(r.weightKg),
    minOrderQty: r.minOrderQty,
  }, r);
}

function summaryToRow(p: ProductSummary): ProductInsert {
  return {
    id: Number(p.id),
    title: p.title.slice(0, 500),
    titleOriginal: p.titleOriginal?.slice(0, 500) ?? null,
    mainImage: p.mainImage.slice(0, 600),
    priceCny: p.priceCny,
    sold: Math.max(0, Math.round(p.sold)),
    vendorId: p.vendorId?.slice(0, 128) ?? null,
    vendorName: p.vendorName?.slice(0, 255) ?? null,
    sourceUrl: p.sourceUrl.slice(0, 600),
    weightKg: p.weightKg ?? null,
    minOrderQty: p.minOrderQty,
    fetchedAt: new Date(),
  };
}

/** Columns the grid needs — never select the big `detail` JSON for lists. */
const summaryColumns = {
  id: products.id,
  title: products.title,
  titleOriginal: products.titleOriginal,
  mainImage: products.mainImage,
  priceCny: products.priceCny,
  sold: products.sold,
  vendorId: products.vendorId,
  vendorName: products.vendorName,
  sourceUrl: products.sourceUrl,
  weightKg: products.weightKg,
  minOrderQty: products.minOrderQty,
  customTitle: products.customTitle,
  fixedPriceBdt: products.fixedPriceBdt,
  markupPercent: products.markupPercent,
  weightOverrideKg: products.weightOverrideKg,
  isFeatured: products.isFeatured,
  heldPriceCny: products.heldPriceCny,
};

/** One multi-row INSERT … ON DUPLICATE KEY UPDATE for a whole result page. */
async function upsertSummaries(items: ProductSummary[]) {
  const rows = items.filter((p) => isOfferId(p.id)).map(summaryToRow);
  if (!rows.length) return;
  await db
    .insert(products)
    .values(rows)
    .onDuplicateKeyUpdate({
      set: {
        title: sql`values(${products.title})`,
        titleOriginal: sql`values(${products.titleOriginal})`,
        mainImage: sql`values(${products.mainImage})`,
        // Search results only carry a "from" price; once full details exist, those prices are the truth.
        priceCny: sql`if(${products.detailFetchedAt} is null, values(${products.priceCny}), ${products.priceCny})`,
        sold: sql`values(${products.sold})`,
        vendorId: sql`values(${products.vendorId})`,
        vendorName: sql`values(${products.vendorName})`,
        weightKg: sql`coalesce(values(${products.weightKg}), ${products.weightKg})`,
        fetchedAt: sql`values(${products.fetchedAt})`,
        updatedAt: new Date(),
      },
    });
}

async function upsertDetail(d: ProductDetail) {
  const id = Number(d.id);
  const [before] = await db
    .select({ priceCny: products.priceCny, detailFetchedAt: products.detailFetchedAt, heldPriceCny: products.heldPriceCny })
    .from(products)
    .where(eq(products.id, id))
    .limit(1);

  const row = { ...summaryToRow(d), detail: d, detailFetchedAt: new Date() };
  await db
    .insert(products)
    .values(row)
    .onDuplicateKeyUpdate({ set: { ...row, id: undefined, updatedAt: new Date() } });

  // Price-change review: compare full-detail prices only (search "from" prices are not comparable).
  if (before?.detailFetchedAt) {
    const approved = before.heldPriceCny != null ? Number(before.heldPriceCny) : Number(before.priceCny);
    if (Math.abs(d.priceCny - approved) < 0.01) {
      // Back to the approved price → nothing to review.
      if (before.heldPriceCny != null) {
        await db
          .update(products)
          .set({ heldPriceCny: null, prevPriceCny: null, priceChangePending: false })
          .where(eq(products.id, id));
      }
    } else if (Math.abs(d.priceCny - Number(before.priceCny)) >= 0.01 || before.heldPriceCny == null) {
      // New price from 1688 → keep selling at the approved price and ask the admin.
      await db
        .update(products)
        .set({ heldPriceCny: approved, prevPriceCny: approved, priceChangePending: true, priceChangedAt: new Date() })
        .where(eq(products.id, id));
    }
  }
}

// ── search ──────────────────────────────────────────────────

export interface SearchPage {
  query: string;
  page: number;
  total: number;
  items: ProductSummary[];
  fromCache: boolean;
}

function searchKey(query: string, page: number) {
  return createHash("sha1").update(`${getProvider().name}|${query}|${page}|${PAGE_SIZE}`).digest("hex");
}

async function loadByIds(ids: number[]): Promise<ProductSummary[]> {
  if (!ids.length) return [];
  const rows = await db
    .select(summaryColumns)
    .from(products)
    .where(and(inArray(products.id, ids), eq(products.isHidden, false)));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.flatMap((id) => {
    const r = byId.get(id);
    return r ? [rowToSummary(r)] : [];
  });
}

/**
 * Keyword or image search. Serves a cached page from MySQL when fresh; otherwise
 * calls the API once, stores every product, and caches the ordered id list.
 * If the API fails, an expired cached page is served instead of an error.
 */
export async function searchProducts(
  input: { keyword?: string; imageUrl?: string },
  page = 1,
  opts: { force?: boolean } = {},
): Promise<SearchPage> {
  const keyword = (input.keyword ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
  const imageUrl = input.imageUrl?.trim();
  const query = imageUrl ? `img:${imageUrl}` : keyword.toLowerCase();
  const safePage = Math.min(Math.max(1, Math.floor(page) || 1), 50);
  if (!query) return { query, page: safePage, total: 0, items: [], fromCache: true };

  const key = searchKey(query, safePage);
  const [cached] = await db.select().from(searchCache).where(eq(searchCache.key, key)).limit(1);

  if (cached && !opts.force && cached.expiresAt > new Date()) {
    return { query, page: safePage, total: cached.total, items: await loadByIds(cached.productIds), fromCache: true };
  }
  if (isOffline()) {
    // Offline (or no API key): what we saved before for this search, else a search over saved products.
    if (cached) return { query, page: safePage, total: cached.total, items: await loadByIds(cached.productIds), fromCache: true };
    return searchSaved(keyword, safePage, query);
  }

  try {
    const result = await getProvider().search({ keyword: keyword || undefined, imageUrl, page: safePage, pageSize: PAGE_SIZE });
    const items = result.items.filter((p) => isOfferId(p.id) && p.priceCny > 0);
    await upsertSummaries(items);
    const ids = items.map((p) => Number(p.id));
    const expiresAt = new Date(Date.now() + SEARCH_TTL_MS);
    await db
      .insert(searchCache)
      .values({ key, query: query.slice(0, 500), page: safePage, total: result.total, productIds: ids, expiresAt })
      .onDuplicateKeyUpdate({ set: { total: result.total, productIds: ids, expiresAt, createdAt: new Date() } });
    // Re-read from MySQL so admin overrides (price, title) and hidden products apply.
    return { query, page: safePage, total: result.total, items: await loadByIds(ids), fromCache: false };
  } catch (err) {
    console.error("[search] provider failed:", (err as Error).message);
    if (cached) {
      return { query, page: safePage, total: cached.total, items: await loadByIds(cached.productIds), fromCache: true };
    }
    return searchSaved(keyword, safePage, query);
  }
}

/**
 * Search only the products already saved in MySQL (used when the API is unavailable).
 * Matches any of the words in the title (or the admin's custom title), best sellers first.
 */
export async function searchSaved(keyword: string, page: number, query = keyword): Promise<SearchPage> {
  const words = keyword
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2)
    .slice(0, 6)
    .map((w) => `%${w.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  if (!words.length) return { query, page, total: 0, items: [], fromCache: true };
  const match = and(
    eq(products.isHidden, false),
    or(...words.flatMap((w) => [like(products.title, w), like(products.customTitle, w)])),
  );
  const [rows, [{ n }]] = await Promise.all([
    db
      .select(summaryColumns)
      .from(products)
      .where(match)
      .orderBy(desc(products.isFeatured), desc(products.sold), desc(products.id))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ n: count() }).from(products).where(match),
  ]);
  return { query, page, total: n, items: rows.map(rowToSummary), fromCache: true };
}

/** Featured products for the home page (picked in Admin → Products). */
export async function getFeaturedProducts(limit = 12): Promise<ProductSummary[]> {
  const rows = await db
    .select(summaryColumns)
    .from(products)
    .where(and(eq(products.isFeatured, true), eq(products.isHidden, false)))
    .orderBy(desc(products.updatedAt))
    .limit(limit);
  return rows.map(rowToSummary);
}

// ── product detail ──────────────────────────────────────────

export interface ProductResult {
  product: ProductDetail;
  stale: boolean; // true → caller should refresh in the background
}

/**
 * Product page data. Fresh cache → instant. Stale cache → returned immediately
 * (caller refreshes in the background with after()). Not cached → fetched now.
 */
export async function getProductDetail(id: string): Promise<ProductResult | null> {
  if (!isOfferId(id)) return null;
  const [row] = await db
    .select({ ...summaryColumns, isHidden: products.isHidden, detail: products.detail, detailFetchedAt: products.detailFetchedAt })
    .from(products)
    .where(eq(products.id, Number(id)))
    .limit(1);
  if (row?.isHidden) return null; // hidden by admin

  if (row?.detail && row.detailFetchedAt) {
    const age = Date.now() - row.detailFetchedAt.getTime();
    const outdated = (row.detail.mapVersion ?? 1) < MAP_VERSION;
    return { product: applyOverrides(repairStored(row.detail), row), stale: !isOffline() && (outdated || age > PRODUCT_TTL_MS) };
  }

  const summary = row ? summaryOnly(rowToSummary(row)) : null;
  if (isOffline()) return summary ? { product: summary, stale: false } : null;
  try {
    const fresh = await refreshProduct(id);
    return fresh ? { product: row ? applyOverrides(fresh, row) : fresh, stale: false } : null;
  } catch (err) {
    // API down: show what the search result told us rather than an error page.
    console.error("[product] provider failed for", id, (err as Error).message);
    if (summary) return { product: summary, stale: false };
    throw err;
  }
}

/**
 * Records saved by an older mapping can have SKUs that point at property names the
 * prop list doesn't contain (e.g. "颜色"/"菱格白色"). Rebuild the props from the SKUs so
 * every variant is selectable, and treat an all-zero stock as "unknown".
 */
function repairStored(d: ProductDetail): ProductDetail {
  if ((d.mapVersion ?? 1) >= MAP_VERSION) return d;
  const known = new Set(d.props.map((p) => p.pid));
  const broken = d.skus.some((s) => Object.keys(s.props).some((pid) => !known.has(pid)));
  let props = d.props;
  if (broken) {
    const map = new Map<string, { pid: string; name: string; values: { vid: string; name: string }[] }>();
    for (const s of d.skus) {
      for (const [pid, vid] of Object.entries(s.props)) {
        if (!map.has(pid)) map.set(pid, { pid, name: pid, values: [] });
        const p = map.get(pid)!;
        if (!p.values.some((v) => v.vid === vid)) p.values.push({ vid, name: vid });
      }
    }
    props = [...map.values()];
  }
  const skus = d.skus.length && d.skus.every((s) => s.stock <= 0) ? d.skus.map((s) => ({ ...s, stock: -1 })) : d.skus;
  const priceCny = d.priceTiers[0]?.priceCny || d.priceCny;
  return { ...d, title: cleanTitle(d.title) || d.title, props, skus, priceCny };
}

/** Product built from search-result data only (no variants). Shown when details can't be fetched. */
function summaryOnly(s: ProductSummary): ProductDetail {
  return { ...s, images: [s.mainImage], props: [], skus: [], priceTiers: [], specs: [], partial: true };
}

/** Fetch one product from the API and store it. Returns null if it no longer exists. */
export async function refreshProduct(id: string): Promise<ProductDetail | null> {
  if (!isOfferId(id) || isOffline()) return null;
  const detail = await getProvider().getProduct(id);
  if (!detail || detail.priceCny <= 0) return null;
  await upsertDetail(detail);
  return detail;
}

/**
 * Used at checkout: make sure every product's price/stock was checked recently.
 * Runs the API calls in parallel and OUTSIDE any DB transaction.
 */
export async function getFreshProducts(ids: string[], maxAgeMs = 60 * 60 * 1000): Promise<Map<string, ProductDetail>> {
  const unique = [...new Set(ids.filter(isOfferId))];
  const out = new Map<string, ProductDetail>();
  if (!unique.length) return out;

  const rows = await db
    .select({ ...summaryColumns, detail: products.detail, detailFetchedAt: products.detailFetchedAt })
    .from(products)
    .where(and(inArray(products.id, unique.map(Number)), eq(products.isHidden, false))); // hidden = not for sale
  const byId = new Map(rows.map((r) => [String(r.id), r]));
  const lastKnown = (r: (typeof rows)[number] | undefined) =>
    r ? (r.detail ? applyOverrides(repairStored(r.detail), r) : summaryOnly(rowToSummary(r))) : undefined;

  await Promise.all(
    unique.map(async (id) => {
      const r = byId.get(id);
      if (!r) return; // unknown or hidden product
      const fresh =
        r?.detail && r.detailFetchedAt && (r.detail.mapVersion ?? 1) >= MAP_VERSION && Date.now() - r.detailFetchedAt.getTime() < maxAgeMs;
      if (fresh || isOffline()) {
        const known = lastKnown(r);
        if (known) out.set(id, known);
        return;
      }
      try {
        const d = await refreshProduct(id);
        if (d) out.set(id, applyOverrides(d, r));
      } catch (err) {
        // API down: fall back to the last known data rather than blocking the order.
        console.error("[checkout] refresh failed for", id, (err as Error).message);
        const known = lastKnown(r);
        if (known) out.set(id, known);
      }
    }),
  );
  return out;
}

/** Remove expired search pages (run from the sync script / cron). */
export async function purgeExpiredSearches() {
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  await db.delete(searchCache).where(lt(searchCache.expiresAt, cutoff));
}
