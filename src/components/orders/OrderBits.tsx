import type { Order, OrderEvent, OrderStatus } from "@/db/schema";
import { bdt, formatDate } from "@/lib/format";
import { STATUS_FLOW, STATUS_INFO, flowIndex } from "@/lib/order-status";

export function StatusBadge({ status }: { status: OrderStatus }) {
  const s = STATUS_INFO[status];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.tone}`}>{s.label}</span>;
}

export function orderTotals(o: Pick<Order, "productTotal" | "chinaLocalFee" | "shippingCharge" | "paidAmount" | "advanceAmount">) {
  const total = o.productTotal + o.chinaLocalFee + o.shippingCharge;
  return { total, due: Math.max(0, total - o.paidAmount), advanceDue: Math.max(0, o.advanceAmount - o.paidAmount) };
}

export function TotalsTable({ order }: { order: Order }) {
  const t = orderTotals(order);
  const row = (label: string, value: string, cls = "") => (
    <div className={`flex justify-between py-1 ${cls}`}>
      <span className="text-muted">{label}</span>
      <span>{value}</span>
    </div>
  );
  return (
    <div className="text-sm">
      {row("Product total", bdt(order.productTotal))}
      {row("China local delivery", order.chinaLocalFee ? bdt(order.chinaLocalFee) : "—")}
      {row(
        `Shipping (${order.shippingMethod === "AIR" ? "air" : "sea"}, ৳${order.shipRatePerKg}/kg)`,
        order.weightKg ? `${bdt(order.shippingCharge)} · ${order.weightKg} kg` : "after weighing",
      )}
      {row("Total", bdt(t.total), "border-t border-line mt-1 pt-2 font-semibold text-ink")}
      {row("Paid", bdt(order.paidAmount))}
      <div className="flex justify-between pt-1 text-base font-bold">
        <span>Due</span>
        <span className="text-brand">{bdt(t.due)}</span>
      </div>
    </div>
  );
}

export function Timeline({ status, events }: { status: OrderStatus; events: OrderEvent[] }) {
  const current = flowIndex(status);
  const off = status === "CANCELLED" || status === "PROBLEM";
  return (
    <div>
      <ol className="flex overflow-x-auto pb-2 scrollbar-none">
        {STATUS_FLOW.map((s, i) => {
          const done = !off && i <= current;
          return (
            <li key={s} className="flex min-w-[92px] flex-1 flex-col items-center text-center">
              <div className="flex w-full items-center">
                <span className={`h-0.5 flex-1 ${i === 0 ? "opacity-0" : done ? "bg-brand" : "bg-line"}`} />
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${done ? "bg-brand text-white" : "bg-gray-200 text-muted"}`}>
                  {done ? "✓" : i + 1}
                </span>
                <span className={`h-0.5 flex-1 ${i === STATUS_FLOW.length - 1 ? "opacity-0" : !off && i < current ? "bg-brand" : "bg-line"}`} />
              </div>
              <span className={`mt-1 px-1 text-[11px] leading-tight ${done ? "text-ink" : "text-muted"}`}>{STATUS_INFO[s].label}</span>
            </li>
          );
        })}
      </ol>
      {events.length ? (
        <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
          {[...events].reverse().map((e) => (
            <li key={e.id} className="flex gap-2">
              <span className="w-36 shrink-0 text-xs text-muted">{formatDate(e.createdAt)}</span>
              <span>
                <b className="font-medium">{STATUS_INFO[e.status].label}</b>
                {e.note ? <span className="text-muted"> — {e.note}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
