import Link from "next/link";
import { asc } from "drizzle-orm";
import { refreshCategory, saveCategory } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { db } from "@/db";
import { categories, type Category } from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const list = await db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id));
  return (
    <div className="max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Categories</h1>
        <p className="text-sm text-muted">
          Each category is filled by searching the API with its <b>keyword</b> (English works best). Products refresh automatically via{" "}
          <code className="rounded bg-gray-100 px-1">npm run sync</code>, or press “Refresh now”.
        </p>
      </div>

      <section className="rounded-xl bg-white p-4 ring-1 ring-line">
        <h2 className="mb-3 font-semibold">Add category</h2>
        <CategoryFields />
      </section>

      <ul className="space-y-2">
        {list.map((c) => (
          <li key={c.id} className="rounded-xl bg-white p-4 ring-1 ring-line">
            <div className="mb-2 flex items-center gap-3 text-sm">
              <Link href={`/category/${c.slug}`} target="_blank" className="font-semibold hover:text-brand">
                {c.icon} {c.name} ↗
              </Link>
              {!c.isActive ? <span className="rounded bg-gray-200 px-2 text-xs">hidden</span> : null}
              <form action={refreshCategory.bind(null, c.id)} className="ml-auto">
                <button className="rounded-md px-3 py-1.5 text-xs ring-1 ring-line hover:ring-brand">⟳ Refresh now</button>
              </form>
            </div>
            <CategoryFields category={c} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function CategoryFields({ category }: { category?: Category }) {
  const input = "w-full rounded-md border border-line px-2.5 py-1.5 text-sm";
  return (
    <ActionForm action={saveCategory} submitLabel={category ? "Save" : "Add"} className="grid items-end gap-2 sm:grid-cols-[60px_1fr_1fr_1fr_80px_auto_auto]">
      {category ? <input type="hidden" name="id" value={category.id} /> : null}
      <label className="text-xs text-muted">
        Icon
        <input name="icon" defaultValue={category?.icon ?? ""} placeholder="🛍️" className={input} />
      </label>
      <label className="text-xs text-muted">
        Name
        <input name="name" required defaultValue={category?.name} className={input} />
      </label>
      <label className="text-xs text-muted">
        API keyword
        <input name="keyword" required defaultValue={category?.keyword} placeholder="e.g. handbag" className={input} />
      </label>
      <label className="text-xs text-muted">
        URL slug
        <input name="slug" defaultValue={category?.slug} placeholder="auto from name" className={input} />
      </label>
      <label className="text-xs text-muted">
        Order
        <input name="sortOrder" type="number" defaultValue={category?.sortOrder ?? 100} className={input} />
      </label>
      <label className="flex items-center gap-1.5 pb-2 text-xs">
        <input type="checkbox" name="showOnHome" defaultChecked={category?.showOnHome ?? true} /> Home
      </label>
      <label className="flex items-center gap-1.5 pb-2 text-xs">
        <input type="checkbox" name="isActive" defaultChecked={category?.isActive ?? true} /> Active
      </label>
    </ActionForm>
  );
}
