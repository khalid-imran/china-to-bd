import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { cancelOrder } from "@/actions/orders";
import { ProductImage } from "@/components/ProductImage";
import { PaymentForm } from "@/components/orders/PaymentForm";
import { StatusBadge, Timeline, TotalsTable, orderTotals } from "@/components/orders/OrderBits";
import { orders } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { loadOrder } from "@/lib/orders";
import { bdt, formatDate } from "@/lib/format";
import { getSettings } from "@/lib/queries";

type Props = { params: Promise<{ orderNo: string }>; searchParams: Promise<{ new?: string }> };

export const metadata: Metadata = { title: "Order details", robots: { index: false } };

export default async function OrderPage({ params, searchParams }: Props) {
  const [{ orderNo }, sp] = await Promise.all([params, searchParams]);
  const session = await requireUser(`/account/orders/${orderNo}`);
  const [order, settings] = await Promise.all([
    loadOrder(and(eq(orders.orderNo, orderNo), eq(orders.userId, session.userId))!),
    getSettings(),
  ]);
  if (!order) notFound();

  const t = orderTotals(order);
  const pendingPayment = order.payments.find((p) => p.status === "PENDING");
  const canPay = !pendingPayment && order.status !== "CANCELLED" && (t.advanceDue > 0 || (order.shippingCharge > 0 && t.due > 0));
  const payAmount = t.advanceDue > 0 ? t.advanceDue : t.due;

  return (
    <div className="space-y-4 px-3 py-4 md:px-5">
      {sp.new ? (
        <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 ring-1 ring-emerald-200">
          🎉 Order placed! {t.advanceDue > 0 ? "Complete the payment below to confirm it." : ""}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold">Order #{order.orderNo}</h1>
        <StatusBadge status={order.status} />
        <span className="text-sm text-muted">{formatDate(order.createdAt)}</span>
        <Link href="/account/orders" className="ml-auto text-sm text-brand">
          ← All orders
        </Link>
      </div>

      <section className="rounded-xl bg-white p-4 ring-1 ring-line">
        <Timeline status={order.status} events={order.events} />
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {canPay ? (
            <section className="rounded-xl bg-white p-4 ring-1 ring-line">
              <h2 className="mb-3 font-semibold">{t.advanceDue > 0 ? "Pay to confirm your order" : "Pay the remaining amount"}</h2>
              <PaymentForm orderNo={order.orderNo} amount={payAmount} bkash={settings.bkashNumber} nagad={settings.nagadNumber} />
            </section>
          ) : null}
          {pendingPayment ? (
            <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
              We received your {pendingPayment.method} payment of {bdt(pendingPayment.amount)} (TrxID {pendingPayment.trxId}). Verification is in progress.
            </p>
          ) : null}

          <section className="overflow-hidden rounded-xl bg-white ring-1 ring-line">
            <h2 className="border-b border-line p-4 font-semibold">Items</h2>
            <ul className="divide-y divide-line">
              {order.items.map((it) => (
                <li key={it.id} className="flex gap-3 p-3">
                  <Link href={`/product/${it.productId}`} className="relative h-16 w-16 shrink-0 overflow-hidden rounded bg-gray-100">
                    <ProductImage src={it.image} alt="" fill sizes="64px" className="object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="line-clamp-2">{it.title}</p>
                    {it.skuLabel ? <p className="text-xs text-muted">{it.skuLabel}</p> : null}
                    <p className="text-xs text-muted">
                      {it.quantity} × {bdt(it.unitBdt)}
                    </p>
                  </div>
                  <p className="text-sm font-semibold">{bdt(it.lineBdt)}</p>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="h-fit space-y-4">
          <section className="rounded-xl bg-white p-4 ring-1 ring-line">
            <h2 className="mb-2 font-semibold">Payment</h2>
            <TotalsTable order={order} />
          </section>
          <section className="rounded-xl bg-white p-4 text-sm ring-1 ring-line">
            <h2 className="mb-2 font-semibold">Delivery to</h2>
            <p>{order.customerName}</p>
            <p>{order.phone}</p>
            <p className="text-muted">
              {order.address}, {order.district}
            </p>
          </section>
          {order.status === "PENDING_PAYMENT" && !pendingPayment ? (
            <form action={cancelOrder.bind(null, order.orderNo)}>
              <button className="w-full rounded-md py-2 text-sm text-red-600 ring-1 ring-red-200 hover:bg-red-50">Cancel order</button>
            </form>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
