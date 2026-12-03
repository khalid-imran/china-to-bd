import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { recordCashPayment, reviewPayment, setWeightAndFees, updateOrderStatus } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { ProductImage } from "@/components/ProductImage";
import { StatusBadge, Timeline, TotalsTable, orderTotals } from "@/components/orders/OrderBits";
import { orders, ORDER_STATUSES } from "@/db/schema";
import { bdt, cny, formatDate } from "@/lib/format";
import { STATUS_INFO } from "@/lib/order-status";
import { loadOrder } from "@/lib/orders";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [order, settings] = await Promise.all([
    loadOrder(eq(orders.id, id), { withUser: true }),
    getSettings(),
  ]);
  if (!order) notFound();

  const t = orderTotals(order);
  const totalCny = order.items.reduce((a, i) => a + i.unitCny * i.quantity, 0);
  const estWeight = order.items.reduce((a, i) => a + (i.weightKg ?? 0) * i.quantity, 0);
  const input = "mt-1 w-full rounded-md border border-line px-3 py-2 text-sm";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/admin/orders" className="text-sm text-muted">
          ← Orders
        </Link>
        <h1 className="text-2xl font-bold">#{order.orderNo}</h1>
        <StatusBadge status={order.status} />
        <span className="text-sm text-muted">{formatDate(order.createdAt)}</span>
        <Link href={`/admin/orders/${order.id}/sheet`} className="ml-auto rounded-md bg-ink px-3 py-2 text-sm font-semibold text-white">
          📄 China order sheet
        </Link>
      </div>

      <section className="rounded-xl bg-white p-4 ring-1 ring-line">
        <Timeline status={order.status} events={order.events} />
      </section>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          <section className="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
            <div className="flex items-center justify-between border-b border-line p-4">
              <h2 className="font-semibold">Items ({order.items.length})</h2>
              <p className="text-sm text-muted">
                Supplier total {cny(totalCny)} · est. {estWeight.toFixed(2)} kg
              </p>
            </div>
            <table className="w-full min-w-[640px] text-sm">
              <tbody className="divide-y divide-line">
                {order.items.map((it) => (
                  <tr key={it.id}>
                    <td className="w-16 p-3">
                      <div className="relative h-14 w-14 overflow-hidden rounded bg-gray-100">
                        <ProductImage src={it.image} alt="" fill sizes="56px" className="object-cover" />
                      </div>
                    </td>
                    <td className="p-3">
                      <a href={it.sourceUrl} target="_blank" rel="noopener noreferrer" className="line-clamp-2 hover:text-brand">
                        {it.title}
                      </a>
                      <p className="text-xs text-muted">
                        {it.skuLabel || "—"} · 1688 #{it.productId}
                        {it.vendorName ? ` · ${it.vendorName}` : ""}
                      </p>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">× {it.quantity}</td>
                    <td className="p-3 text-right whitespace-nowrap text-muted">{cny(it.unitCny)}</td>
                    <td className="p-3 text-right whitespace-nowrap font-medium">{bdt(it.lineBdt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="rounded-xl bg-white p-4 ring-1 ring-line">
            <h2 className="mb-3 font-semibold">Payments</h2>
            {order.payments.length === 0 ? <p className="text-sm text-muted">No payments yet.</p> : null}
            <ul className="divide-y divide-line text-sm">
              {order.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                  <b>{bdt(p.amount)}</b>
                  <span>
                    {p.method} · {p.purpose.toLowerCase()}
                  </span>
                  <span className="font-mono text-xs">{p.trxId}</span>
                  {p.senderNumber ? <span className="text-muted">from {p.senderNumber}</span> : null}
                  <span className="text-xs text-muted">{formatDate(p.createdAt)}</span>
                  {p.status === "PENDING" ? (
                    <span className="ml-auto flex gap-2">
                      <form action={reviewPayment.bind(null, p.id, true)}>
                        <button className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">✓ Verify</button>
                      </form>
                      <form action={reviewPayment.bind(null, p.id, false)}>
                        <button className="rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-red-600 ring-1 ring-red-200">✗ Reject</button>
                      </form>
                    </span>
                  ) : (
                    <span className={`ml-auto text-xs font-semibold ${p.status === "VERIFIED" ? "text-emerald-700" : "text-red-600"}`}>{p.status}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>

        <div className="space-y-4">
          <section className="rounded-xl bg-white p-4 ring-1 ring-line">
            <h2 className="mb-2 font-semibold">Money</h2>
            <TotalsTable order={order} />
            {t.advanceDue > 0 ? <p className="mt-2 text-xs text-amber-700">Advance still due: {bdt(t.advanceDue)}</p> : null}
          </section>

          <section className="rounded-xl bg-white p-4 ring-1 ring-line">
            <h2 className="mb-3 font-semibold">Update status</h2>
            <ActionForm action={updateOrderStatus} submitLabel="Update status">
              <input type="hidden" name="orderId" value={order.id} />
              <select name="status" defaultValue={order.status} className={input}>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_INFO[s].label}
                  </option>
                ))}
              </select>
              <input name="note" placeholder="Note for the customer (optional)" className={input} />
            </ActionForm>
          </section>

          <section className="rounded-xl bg-white p-4 ring-1 ring-line">
            <h2 className="mb-1 font-semibold">Weight & shipping charge</h2>
            <p className="mb-3 text-xs text-muted">
              Enter the real weight from the China warehouse. Special rate: air ৳{settings.airRateSpecialPerKg} · sea ৳{settings.seaRateSpecialPerKg}
            </p>
            <ActionForm action={setWeightAndFees} submitLabel="Save weight" className="grid grid-cols-3 gap-2">
              <input type="hidden" name="orderId" value={order.id} />
              <label className="text-xs">
                Weight (kg)
                <input name="weightKg" type="number" step="0.01" min="0" defaultValue={order.weightKg ?? ""} required className={input} />
              </label>
              <label className="text-xs">
                ৳ per kg
                <input name="ratePerKg" type="number" min="0" defaultValue={order.shipRatePerKg} required className={input} />
              </label>
              <label className="text-xs">
                China local ৳
                <input name="chinaLocalFee" type="number" min="0" defaultValue={order.chinaLocalFee} className={input} />
              </label>
            </ActionForm>
          </section>

          <section className="rounded-xl bg-white p-4 ring-1 ring-line">
            <h2 className="mb-3 font-semibold">Record cash payment</h2>
            <ActionForm action={recordCashPayment} submitLabel="Add payment" className="grid grid-cols-2 gap-2" confirm="Record this cash payment?">
              <input type="hidden" name="orderId" value={order.id} />
              <input name="amount" type="number" min="1" placeholder="Amount ৳" defaultValue={t.due || ""} required className={input} />
              <input name="note" placeholder="Note" className={input} />
            </ActionForm>
          </section>

          <section className="rounded-xl bg-white p-4 text-sm ring-1 ring-line">
            <h2 className="mb-2 font-semibold">Customer</h2>
            <p>
              {order.customerName} · <a href={`tel:${order.phone}`} className="text-brand">{order.phone}</a>
            </p>
            <p className="text-muted">
              {order.address}, {order.district}
            </p>
            {order.note ? <p className="mt-1 rounded bg-amber-50 p-2 text-amber-900">“{order.note}”</p> : null}
            <p className="mt-2 text-xs text-muted">
              Account: {order.user.name} ({order.user.phone}) · {order.shippingMethod === "AIR" ? "✈️ Air" : "🚢 Sea"} · rate snapshot ¥1 = ৳
              {order.cnyRate}, markup {order.markupPercent}%
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
