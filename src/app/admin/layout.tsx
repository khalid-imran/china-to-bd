import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "@/actions/auth";
import { requireAdmin } from "@/lib/auth";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { products } from "@/db/schema";
import { getSettings } from "@/lib/queries";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

const NAV = [
  ["/admin", "📊", "Dashboard"],
  ["/admin/orders", "📦", "Orders"],
  ["/admin/products", "🏷️", "Products"],
  ["/admin/price-changes", "💱", "Price changes"],
  ["/admin/categories", "🗂️", "Categories"],
  ["/admin/settings", "⚙️", "Settings"],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [session, settings, [priceChanges]] = await Promise.all([
    requireAdmin(),
    getSettings(),
    db.select({ n: count() }).from(products).where(eq(products.priceChangePending, true)),
  ]);
  return (
    <div className="flex min-h-screen">
      <aside className="no-print sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-line bg-white md:flex">
        <Link href="/admin" className="flex items-center gap-2 border-b border-line px-4 py-4">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand font-black text-white">{settings.siteName.charAt(0)}</span>
          <span className="font-bold">{settings.siteName} Admin</span>
        </Link>
        <nav className="flex-1 space-y-0.5 p-2">
          {NAV.map(([href, icon, label]) => (
            <Link key={href} href={href} className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm hover:bg-brand-soft hover:text-brand">
              <span aria-hidden>{icon}</span>
              {label}
              {href === "/admin/price-changes" && priceChanges.n > 0 ? (
                <span className="ml-auto rounded-full bg-brand px-2 text-xs font-bold leading-5 text-white">{priceChanges.n}</span>
              ) : null}
            </Link>
          ))}
          <Link href="/" className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm hover:bg-gray-100">
            <span aria-hidden>🛍️</span>View store
          </Link>
        </nav>
        <div className="border-t border-line p-3 text-sm">
          <p className="truncate text-muted">{session.name}</p>
          <form action={logout}>
            <button className="mt-1 text-red-600 hover:underline">Sign out</button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <nav className="no-print flex gap-1 overflow-x-auto border-b border-line bg-white p-2 md:hidden">
          {NAV.map(([href, icon, label]) => (
            <Link key={href} href={href} className="shrink-0 rounded-md px-3 py-1.5 text-sm hover:bg-gray-100">
              {icon} {label}
            </Link>
          ))}
        </nav>
        <div className="p-4 md:p-6">{children}</div>
      </div>
    </div>
  );
}
