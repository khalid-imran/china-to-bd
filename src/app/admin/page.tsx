import Link from "next/link";
import { count, desc, eq, gte, sum } from "drizzle-orm";
import { StatusBadge } from "@/components/orders/OrderBits";
import { db } from "@/db";
import { orders, payments, products, type OrderStatus } from "@/db/schema";
import { offlineReason } from "@/lib/products/provider";
import { bdt, formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const startOfDay = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" }) + "T00:00:00+06:00");

  // Independent queries run in parallel.
  const [byStatus, [today], [pendingPayments], recent, [saved], [priceChanges]] = await Promise.all([
    db.select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status),
    db
      .select({ n: count(), total: sum(orders.productTotal), paid: sum(orders.paidAmount) })
      .from(orders)
      .where(gte(orders.createdAt, startOfDay)),
    db.select({ n: count() }).from(payments).where(eq(payments.status, "PENDING")),
    db.select().from(orders).orderBy(desc(orders.id)).limit(10),
    db.select({ n: count() }).from(products),
    db.select({ n: count() }).from(products).where(eq(products.priceChangePending, true)),
  ]);
  const offline = offlineReason();
  const counts = new Map(byStatus.map((r) => [r.status, r.n]));
  const c = (s: OrderStatus) => counts.get(s) ?? 0;

  const cards = [
    { label: "Payments to verify", value: pendingPayments.n, href: "/admin/orders?status=PAYMENT_REVIEW", hot: pendingPayments.n > 0 },
    { label: "Paid — send to China", value: c("PAID"), href: "/admin/orders?status=PAID", hot: c("PAID") > 0 },
    { label: "In China / shipping", value: c("SENT_TO_CHINA") + c("PURCHASED") + c("CN_WAREHOUSE") + c("SHIPPED"), href: "/admin/orders?status=active" },
    { label: "Arrived in BD", value: c("BD_ARRIVED") + c("OUT_FOR_DELIVERY"), href: "/admin/orders?status=BD_ARRIVED" },
    { label: "Problems", value: c("PROBLEM"), href: "/admin/orders?status=PROBLEM", hot: c("PROBLEM") > 0 },
    { label: "Price changes to review", value: priceChanges.n, href: "/admin/price-changes", hot: priceChanges.n > 0 },
    { label: "Orders today", value: today.n, sub: bdt(Number(today.total ?? 0)) },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <Link
          href="/admin/products"
          className={`ml-auto rounded-full px-3 py-1.5 text-xs font-medium ring-1 ${offline ? "bg-amber-50 text-amber-900 ring-amber-200" : "bg-emerald-50 text-emerald-800 ring-emerald-200"}`}
        >
          {offline ? `● 1688 API offline — ${offline}. Store uses ${saved.n.toLocaleString()} saved products.` : `● 1688 API online · ${saved.n.toLocaleString()} products saved`}
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {cards.map((card) => {
          const body = (
            <div className={`h-full rounded-xl bg-white p-4 ring-1 ${card.hot ? "ring-brand" : "ring-line"}`}>
              <p className="text-xs text-muted">{card.label}</p>
              <p className={`mt-1 text-2xl font-bold ${card.hot ? "text-brand" : ""}`}>{card.value}</p>
              {card.sub ? <p className="text-xs text-muted">{card.sub}</p> : null}
            </div>
          );
          return card.href ? (
            <Link key={card.label} href={card.href}>
              {body}
            </Link>
          ) : (
            <div key={card.label}>{body}</div>
          );
        })}
      </div>

      <section className="overflow-hidden rounded-xl bg-white ring-1 ring-line">
        <div className="flex items-center justify-between border-b border-line p-4">
          <h2 className="font-semibold">Latest orders</h2>
          <Link href="/admin/orders" className="text-sm text-brand">
            All orders →
          </Link>
        </div>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-line">
            {recent.map((o) => (
              <tr key={o.id} className="hover:bg-gray-50">
                <td className="p-3">
                  <Link href={`/admin/orders/${o.id}`} className="font-semibold text-brand">
                    #{o.orderNo}
                  </Link>
                </td>
                <td className="p-3">{o.customerName}</td>
                <td className="hidden p-3 text-muted md:table-cell">{formatDate(o.createdAt)}</td>
                <td className="p-3">
                  <StatusBadge status={o.status} />
                </td>
                <td className="p-3 text-right font-medium">{bdt(o.productTotal)}</td>
              </tr>
            ))}
            {recent.length === 0 ? (
              <tr>
                <td className="p-6 text-center text-muted">No orders yet.</td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
