import Link from "next/link";
import { and, count, desc, eq, isNotNull, like, lt, or, sql, type SQL } from "drizzle-orm";
import { setProductFlag } from "@/actions/admin";
import { ProductImage } from "@/components/ProductImage";
import { db } from "@/db";
import { products } from "@/db/schema";
import { bdt, cleanTitle, cny } from "@/lib/format";
import { saleBdt } from "@/lib/pricing";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

const PAGE = 50;
const FILTERS = [
  ["all", "All"],
  ["featured", "⭐ Featured"],
  ["edited", "✏️ Edited"],
  ["hidden", "🚫 Hidden"],
  ["full", "Full details"],
  ["basic", "Search data only"],
] as const;

type Props = { searchParams: Promise<{ q?: string; f?: string; before?: string }> };

export default async function AdminProductsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const f = FILTERS.some(([k]) => k === sp.f) ? sp.f! : "all";
  // Keyset cursor "<updatedAtMs>_<id>" (no OFFSET on a growing table).
  const [cMs, cId] = (sp.before ?? "").split("_").map(Number);

  const where: SQL[] = [];
  if (q) {
    const term = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(/^\d{6,16}$/.test(q) ? eq(products.id, Number(q)) : or(like(products.title, term), like(products.customTitle, term))!);
  }
  if (f === "featured") where.push(eq(products.isFeatured, true));
  if (f === "hidden") where.push(eq(products.isHidden, true));
  if (f === "full") where.push(isNotNull(products.detailFetchedAt));
  if (f === "basic") where.push(sql`${products.detailFetchedAt} is null`);
  if (f === "edited")
    where.push(or(isNotNull(products.customTitle), isNotNull(products.fixedPriceBdt), isNotNull(products.markupPercent), isNotNull(products.weightOverrideKg))!);
  if (cMs && cId) {
    const at = new Date(cMs);
    where.push(or(lt(products.updatedAt, at), and(eq(products.updatedAt, at), lt(products.id, cId)))!);
  }

  const [settings, rows, [stats]] = await Promise.all([
    getSettings(),
    db
      .select({
        id: products.id,
        title: products.title,
        customTitle: products.customTitle,
        mainImage: products.mainImage,
        priceCny: products.priceCny,
        sold: products.sold,
        weightKg: products.weightKg,
        weightOverrideKg: products.weightOverrideKg,
        fixedPriceBdt: products.fixedPriceBdt,
        heldPriceCny: products.heldPriceCny,
        priceChangePending: products.priceChangePending,
        markupPercent: products.markupPercent,
        isHidden: products.isHidden,
        isFeatured: products.isFeatured,
        detailFetchedAt: products.detailFetchedAt,
        sourceUrl: products.sourceUrl,
        updatedAt: products.updatedAt,
      })
      .from(products)
      .where(where.length ? and(...where) : undefined)
      .orderBy(desc(products.updatedAt), desc(products.id))
      .limit(PAGE + 1),
    db
      .select({
        total: count(),
        featured: sql<number>`sum(${products.isFeatured})`,
        hidden: sql<number>`sum(${products.isHidden})`,
        full: sql<number>`sum(${products.detailFetchedAt} is not null)`,
      })
      .from(products),
  ]);
  const hasMore = rows.length > PAGE;
  const list = rows.slice(0, PAGE);
  const last = list[list.length - 1];
  const link = (extra: Record<string, string>) =>
    `/admin/products?${new URLSearchParams({ ...(q ? { q } : {}), ...(f !== "all" ? { f } : {}), ...extra })}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <h1 className="text-2xl font-bold">Products</h1>
          <p className="text-sm text-muted">
            {Number(stats.total).toLocaleString()} saved · {Number(stats.full ?? 0)} with full details · {Number(stats.featured ?? 0)} featured ·{" "}
            {Number(stats.hidden ?? 0)} hidden
          </p>
        </div>
        <form className="ml-auto flex gap-2">
          {f !== "all" ? <input type="hidden" name="f" value={f} /> : null}
          <input name="q" defaultValue={q} placeholder="Search title or 1688 ID" className="w-64 rounded-md border border-line px-3 py-2 text-sm" />
          <button className="rounded-md bg-ink px-3 py-2 text-sm text-white">Search</button>
        </form>
      </div>

      <div className="flex gap-1 overflow-x-auto scrollbar-none">
        {FILTERS.map(([key, label]) => (
          <Link
            key={key}
            href={`/admin/products?${new URLSearchParams({ ...(q ? { q } : {}), ...(key !== "all" ? { f: key } : {}) })}`}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${f === key ? "bg-brand text-white" : "bg-white ring-1 ring-line hover:ring-brand"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-muted">
            <tr>
              <th className="p-3">Product</th>
              <th className="p-3 text-right">1688 price</th>
              <th className="p-3 text-right">Sale price</th>
              <th className="p-3 text-right">Sold</th>
              <th className="p-3 text-right">Weight</th>
              <th className="p-3">Data</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((p) => {
              const edited = p.customTitle || p.fixedPriceBdt || p.markupPercent != null || p.weightOverrideKg != null;
              const weight = p.weightOverrideKg ?? p.weightKg;
              return (
                <tr key={p.id} className={p.isHidden ? "bg-gray-50 opacity-60" : "hover:bg-gray-50"}>
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded bg-gray-100">
                        <ProductImage src={p.mainImage} alt="" fill sizes="48px" className="object-cover" />
                      </div>
                      <div className="min-w-0">
                        <Link href={`/admin/products/${p.id}`} className="line-clamp-1 max-w-md font-medium hover:text-brand">
                          {p.customTitle || cleanTitle(p.title) || p.title}
                        </Link>
                        <p className="text-xs text-muted">
                          #{p.id}
                          {p.isFeatured ? <span className="ml-2 rounded bg-amber-100 px-1.5 text-amber-800">⭐ featured</span> : null}
                          {p.isHidden ? <span className="ml-2 rounded bg-gray-200 px-1.5">hidden</span> : null}
                          {edited ? <span className="ml-2 rounded bg-sky-100 px-1.5 text-sky-800">edited</span> : null}
                          {p.priceChangePending ? (
                            <Link href="/admin/price-changes" className="ml-2 rounded bg-red-100 px-1.5 text-red-700">
                              price changed
                            </Link>
                          ) : null}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-right text-muted">{cny(p.priceCny)}</td>
                  <td className="p-3 text-right font-semibold">
                    {bdt(saleBdt(p.heldPriceCny ?? p.priceCny, settings, p))}
                    <span className="block text-[11px] font-normal text-muted">
                      {p.fixedPriceBdt ? "fixed" : p.markupPercent != null ? `markup ${p.markupPercent}%` : `auto (${settings.markupPercent}%)`}
                    </span>
                  </td>
                  <td className="p-3 text-right">{p.sold.toLocaleString()}</td>
                  <td className="p-3 text-right">{weight ? `${weight} kg` : "—"}</td>
                  <td className="p-3 text-xs">{p.detailFetchedAt ? <span className="text-emerald-700">Full details</span> : <span className="text-muted">Search only</span>}</td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1.5">
                      <form action={setProductFlag.bind(null, p.id, "isFeatured", !p.isFeatured)}>
                        <button className="rounded-md px-2 py-1 text-xs ring-1 ring-line hover:ring-brand" title={p.isFeatured ? "Remove from featured" : "Feature on home page"}>
                          {p.isFeatured ? "☆ Unfeature" : "⭐ Feature"}
                        </button>
                      </form>
                      <form action={setProductFlag.bind(null, p.id, "isHidden", !p.isHidden)}>
                        <button className="rounded-md px-2 py-1 text-xs ring-1 ring-line hover:ring-brand">{p.isHidden ? "Show" : "Hide"}</button>
                      </form>
                      <Link href={`/admin/products/${p.id}`} className="rounded-md bg-brand px-2.5 py-1 text-xs font-semibold text-white">
                        Edit
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
            {list.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted">
                  No products here. Products are saved automatically when customers browse the store.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between">
        {sp.before ? (
          <Link href={link({})} className="text-sm text-brand">
            ← First page
          </Link>
        ) : (
          <span />
        )}
        {hasMore && last ? (
          <Link href={link({ before: `${last.updatedAt.getTime()}_${last.id}` })} className="text-sm text-brand">
            Next page →
          </Link>
        ) : null}
      </div>
    </div>
  );
}
