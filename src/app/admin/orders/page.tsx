import Link from "next/link";
import { and, desc, eq, inArray, like, lt, or, type SQL } from "drizzle-orm";
import { StatusBadge, orderTotals } from "@/components/orders/OrderBits";
import { db } from "@/db";
import { orders, ORDER_STATUSES, type OrderStatus } from "@/db/schema";
import { bdt, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

const PAGE = 50;
const TABS: [key: string, label: string, statuses: OrderStatus[] | null][] = [
  ["all", "All", null],
  ["PAYMENT_REVIEW", "Verify payment", ["PAYMENT_REVIEW"]],
  ["PAID", "Send to China", ["PAID"]],
  ["active", "In progress", ["SENT_TO_CHINA", "PURCHASED", "CN_WAREHOUSE", "SHIPPED"]],
  ["BD_ARRIVED", "Arrived", ["BD_ARRIVED", "OUT_FOR_DELIVERY"]],
  ["DELIVERED", "Delivered", ["DELIVERED"]],
  ["PENDING_PAYMENT", "Unpaid", ["PENDING_PAYMENT"]],
  ["PROBLEM", "Problem", ["PROBLEM"]],
  ["CANCELLED", "Cancelled", ["CANCELLED"]],
];

type Props = { searchParams: Promise<{ status?: string; q?: string; before?: string }> };

export default async function AdminOrdersPage({ searchParams }: Props) {
  const sp = await searchParams;
  const tab = TABS.find(([k]) => k === sp.status) ?? TABS[0];
  const q = (sp.q ?? "").trim();
  const before = Number(sp.before) || 0;

  const where: SQL[] = [];
  if (tab[2]) where.push(inArray(orders.status, tab[2].filter((s) => ORDER_STATUSES.includes(s))));
  if (q) where.push(or(eq(orders.orderNo, q.toUpperCase()), like(orders.phone, `${q.replace(/[^\d]/g, "")}%`))!);
  if (before) where.push(lt(orders.id, before)); // keyset pagination (no OFFSET)

  const rows = await db
    .select()
    .from(orders)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(orders.id))
    .limit(PAGE + 1);
  const hasMore = rows.length > PAGE;
  const list = rows.slice(0, PAGE);
  const link = (extra: Record<string, string>) =>
    `/admin/orders?${new URLSearchParams({ ...(tab[0] !== "all" ? { status: tab[0] } : {}), ...(q ? { q } : {}), ...extra })}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">Orders</h1>
        <form className="ml-auto flex gap-2">
          {tab[0] !== "all" ? <input type="hidden" name="status" value={tab[0]} /> : null}
          <input name="q" defaultValue={q} placeholder="Order no. or phone" className="rounded-md border border-line px-3 py-2 text-sm" />
          <button className="rounded-md bg-ink px-3 py-2 text-sm text-white">Search</button>
        </form>
      </div>

      <div className="flex gap-1 overflow-x-auto scrollbar-none">
        {TABS.map(([key, label]) => (
          <Link
            key={key}
            href={key === "all" ? "/admin/orders" : `/admin/orders?status=${key}`}
            className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${tab[0] === key ? "bg-brand text-white" : "bg-white ring-1 ring-line hover:ring-brand"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase text-muted">
            <tr>
              <th className="p-3">Order</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Date</th>
              <th className="p-3">Ship</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Total</th>
              <th className="p-3 text-right">Due</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((o) => {
              const t = orderTotals(o);
              return (
                <tr key={o.id} className="hover:bg-gray-50">
                  <td className="p-3">
                    <Link href={`/admin/orders/${o.id}`} className="font-semibold text-brand">
                      #{o.orderNo}
                    </Link>
                  </td>
                  <td className="p-3">
                    {o.customerName}
                    <span className="block text-xs text-muted">
                      {o.phone} · {o.district}
                    </span>
                  </td>
                  <td className="p-3 text-muted">{formatDate(o.createdAt)}</td>
                  <td className="p-3">{o.shippingMethod === "AIR" ? "✈️" : "🚢"}</td>
                  <td className="p-3">
                    <StatusBadge status={o.status} />
                  </td>
                  <td className="p-3 text-right">{bdt(t.total)}</td>
                  <td className={`p-3 text-right font-medium ${t.due > 0 ? "text-brand" : "text-muted"}`}>{bdt(t.due)}</td>
                </tr>
              );
            })}
            {list.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted">
                  No orders here.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="flex justify-between">
        {before ? (
          <Link href={link({})} className="text-sm text-brand">
            ← Newest
          </Link>
        ) : (
          <span />
        )}
        {hasMore ? (
          <Link href={link({ before: String(list[list.length - 1].id) })} className="text-sm text-brand">
            Older orders →
          </Link>
        ) : null}
      </div>
    </div>
  );
}
