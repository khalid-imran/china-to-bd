import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { logout } from "@/actions/auth";
import { StatusBadge, orderTotals } from "@/components/orders/OrderBits";
import { db } from "@/db";
import { orders } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { bdt, formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

export default async function MyOrdersPage() {
  const session = await requireUser();
  const list = await db
    .select()
    .from(orders)
    .where(eq(orders.userId, session.userId))
    .orderBy(desc(orders.createdAt))
    .limit(100);

  return (
    <div className="px-3 py-4 md:px-5">
      <div className="mb-3 flex items-center justify-between">
        <h1 className="text-xl font-bold">My orders</h1>
        <form action={logout}>
          <button className="text-sm text-muted hover:text-brand">Sign out</button>
        </form>
      </div>
      {list.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-muted ring-1 ring-line">
          No orders yet. <Link href="/" className="text-brand underline">Start shopping</Link>
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl bg-white ring-1 ring-line">
          {list.map((o) => {
            const t = orderTotals(o);
            return (
              <li key={o.id}>
                <Link href={`/account/orders/${o.orderNo}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:bg-gray-50">
                  <span className="font-semibold">#{o.orderNo}</span>
                  <StatusBadge status={o.status} />
                  <span className="text-sm text-muted">{formatDate(o.createdAt)}</span>
                  <span className="ml-auto text-sm">
                    Total <b>{bdt(t.total)}</b>
                    {t.due > 0 ? <span className="ml-2 text-brand">Due {bdt(t.due)}</span> : null}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
