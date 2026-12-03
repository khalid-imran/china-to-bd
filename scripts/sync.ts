// Refresh homepage/category data in the background so visitors never wait for the API.
// Run every few hours from cron on the VPS:
//   0 */6 * * *  cd /var/www/china-to-bd && /usr/bin/npm run sync >> /var/log/china-to-bd-sync.log 2>&1
// Usage: npm run sync            (all active categories, first 2 pages)
//        npm run sync -- 3       (first 3 pages)
import "dotenv/config";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { purgeExpiredSearches, searchProducts } from "@/lib/products/service";

async function main() {
  const pages = Math.max(1, Number(process.argv[2] ?? 2));
  const cats = await db.select().from(categories).where(eq(categories.isActive, true)).orderBy(asc(categories.sortOrder));
  let calls = 0;
  for (const c of cats) {
    for (let page = 1; page <= pages; page++) {
      try {
        const r = await searchProducts({ keyword: c.keyword }, page, { force: true });
        calls++;
        console.log(`✔ ${c.name} p${page}: ${r.items.length} items (total ${r.total})`);
      } catch (err) {
        console.error(`✖ ${c.name} p${page}:`, (err as Error).message);
      }
    }
  }
  await purgeExpiredSearches();
  console.log(`Done. ${calls} API calls. Restart is not needed; pages pick up new data within 10 minutes.`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
