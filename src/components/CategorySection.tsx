import Link from "next/link";
import type { Category } from "@/db/schema";
import { cachedSearch, getSettings } from "@/lib/queries";
import { ProductGrid } from "./ProductCard";

/** One homepage row. Each row streams in on its own (wrapped in <Suspense>). */
export async function CategorySection({ category, eager = false }: { category: Category; eager?: boolean }) {
  const [settings, result] = await Promise.all([
    getSettings(),
    cachedSearch(category.keyword, 1).catch(() => null),
  ]);
  const items = result?.items.slice(0, 12) ?? [];
  if (!items.length) return null;
  return (
    <section className={eager ? "" : "cv-auto"}>
      <div className="mb-2.5 flex items-end justify-between">
        <h2 className="flex items-center gap-2 border-l-4 border-brand pl-2.5 text-lg font-bold">
          <span aria-hidden>{category.icon}</span>
          {category.name}
        </h2>
        <Link href={`/category/${category.slug}`} className="text-sm font-medium text-brand hover:underline">
          View all ›
        </Link>
      </div>
      <ProductGrid items={items} pricing={settings} priorityCount={eager ? 5 : 0} />
    </section>
  );
}
