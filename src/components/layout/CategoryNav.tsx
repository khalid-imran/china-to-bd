import Link from "next/link";
import { getCategories } from "@/lib/queries";

/** Narrow icon column on desktop (like the reference sites), horizontal chips on mobile. */
export async function CategorySidebar() {
  const cats = await getCategories();
  return (
    <aside className="sticky top-[61px] hidden h-[calc(100vh-61px)] w-[92px] shrink-0 overflow-y-auto border-r border-line bg-white scrollbar-none lg:block">
      <nav aria-label="Categories" className="py-2">
        {cats.map((c) => (
          <Link
            key={c.id}
            href={`/category/${c.slug}`}
            prefetch={false}
            className="flex flex-col items-center gap-1 border-l-2 border-transparent px-1.5 py-2.5 text-center text-[11px] leading-tight text-ink transition hover:border-brand hover:bg-brand-soft hover:text-brand"
          >
            <span className="text-2xl" aria-hidden>
              {c.icon || "🛍️"}
            </span>
            {c.name}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

export async function CategoryChips() {
  const cats = await getCategories();
  return (
    <nav aria-label="Categories" className="flex gap-2 overflow-x-auto px-3 py-2 scrollbar-none lg:hidden">
      {cats.map((c) => (
        <Link
          key={c.id}
          href={`/category/${c.slug}`}
          prefetch={false}
          className="flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-ink ring-1 ring-line"
        >
          <span aria-hidden>{c.icon}</span>
          {c.name}
        </Link>
      ))}
    </nav>
  );
}
