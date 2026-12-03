// Download FULL details (colours, sizes, price tiers) for a few products you will show in a demo.
// Uses exactly 1 API call per product, even when PROVIDER_OFFLINE=1 is set in .env.
// Usage: npm run prefetch -- 4                 (first 4 products of the first homepage category)
//        npm run prefetch -- 3 bags            (first 3 products of the "bags" category)
//        npm run prefetch -- 741937132992      (one specific product id)
import "dotenv/config";
process.env.PROVIDER_OFFLINE = ""; // this script is the one place allowed to call the API

import { createHash } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories, products, searchCache } from "@/db/schema";
import { getProvider } from "@/lib/products/provider";
import { PAGE_SIZE, refreshProduct } from "@/lib/products/service";

async function main() {
  const [a, b] = process.argv.slice(2);
  let ids: string[] = [];

  if (a && /^\d{6,16}$/.test(a)) {
    ids = [a];
  } else {
    const count = Math.min(20, Math.max(1, Number(a) || 4));
    const [cat] = b
      ? await db.select().from(categories).where(eq(categories.slug, b)).limit(1)
      : await db.select().from(categories).where(and(eq(categories.isActive, true), eq(categories.showOnHome, true))).orderBy(asc(categories.sortOrder)).limit(1);
    if (!cat) throw new Error(`Category "${b ?? "(home)"}" not found.`);
    // Same cache key the site uses (provider|query|page|size) → only pages saved by THIS provider.
    const query = cat.keyword.trim().replace(/\s+/g, " ").toLowerCase();
    const key = createHash("sha1").update(`${getProvider().name}|${query}|1|${PAGE_SIZE}`).digest("hex");
    const [page] = await db.select().from(searchCache).where(eq(searchCache.key, key)).limit(1);
    if (!page) throw new Error(`No saved products for "${cat.name}" yet — open that category on the site first.`);
    // Skip products that already have full details.
    const withDetail = new Set(
      (await db.select({ id: products.id, detail: products.detailFetchedAt }).from(products)).filter((p) => p.detail).map((p) => p.id),
    );
    ids = page.productIds.filter((id) => !withDetail.has(id)).slice(0, count).map(String);
    console.log(`${cat.name}: fetching ${ids.length} product(s) = ${ids.length} API call(s)`);
  }

  for (const id of ids) {
    try {
      const d = await refreshProduct(id);
      console.log(d ? `✔ ${id}  ${d.props.map((p) => `${p.name}(${p.values.length})`).join(" ") || "no variants"}  ${d.title.slice(0, 50)}` : `✖ ${id} not found`);
    } catch (err) {
      console.error(`✖ ${id}:`, (err as Error).message);
    }
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("✖", err.message);
  process.exit(1);
});
