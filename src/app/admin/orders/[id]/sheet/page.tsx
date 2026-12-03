import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { CopyButton, PrintButton } from "@/components/admin/ClientButtons";
import { ProductImage } from "@/components/ProductImage";
import { orders } from "@/db/schema";
import { cny, formatDate } from "@/lib/format";
import { loadOrder } from "@/lib/orders";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

/** Printable purchase list for the China team (+ a WhatsApp-ready text version). */
export default async function ChinaSheetPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [order, settings] = await Promise.all([
    loadOrder(eq(orders.id, id)),
    getSettings(),
  ]);
  if (!order) notFound();

  // Group by supplier so the China team can buy each shop's items together.
  const bySupplier = new Map<string, typeof order.items>();
  for (const it of order.items) {
    const k = it.vendorName || it.vendorId || "Unknown supplier";
    bySupplier.set(k, [...(bySupplier.get(k) ?? []), it]);
  }
  const totalCny = order.items.reduce((a, i) => a + i.unitCny * i.quantity, 0);
  const totalQty = order.items.reduce((a, i) => a + i.quantity, 0);

  const text = [
    `🧾 ${settings.siteName} order #${order.orderNo}`,
    `Shipping: ${order.shippingMethod === "AIR" ? "AIR ✈️" : "SEA 🚢"} | Mark: ${order.orderNo}`,
    "",
    ...[...bySupplier.entries()].flatMap(([supplier, items]) => [
      `🏭 ${supplier}`,
      ...items.map((it, i) => `${i + 1}) ${it.sourceUrl}\n   ${it.skuLabel || "default"} × ${it.quantity} @ ¥${it.unitCny.toFixed(2)}`),
      "",
    ]),
    `Total: ${totalQty} pcs · ¥${totalCny.toFixed(2)}`,
  ].join("\n");

  return (
    <div className="mx-auto max-w-4xl space-y-4 bg-white p-4 md:p-8 print:p-0">
      <div className="no-print flex flex-wrap items-center gap-2">
        <Link href={`/admin/orders/${order.id}`} className="text-sm text-muted">
          ← Back to order
        </Link>
        <span className="ml-auto" />
        <CopyButton text={text} label="📋 Copy for WhatsApp" />
        <PrintButton />
      </div>

      <header className="flex items-start justify-between border-b-2 border-ink pb-3">
        <div>
          <h1 className="text-2xl font-bold">Purchase order #{order.orderNo}</h1>
          <p className="text-sm">
            {formatDate(order.createdAt)} · Shipping: <b>{order.shippingMethod === "AIR" ? "AIR" : "SEA"}</b> · Shipping mark: <b>{order.orderNo}</b>
          </p>
        </div>
        <div className="text-right text-sm">
          <p className="font-bold">{settings.siteName}</p>
          {settings.addressCn ? <p className="max-w-56 text-xs">{settings.addressCn}</p> : null}
        </div>
      </header>

      {[...bySupplier.entries()].map(([supplier, items]) => (
        <section key={supplier} className="break-inside-avoid">
          <h2 className="mb-2 font-semibold">🏭 {supplier}</h2>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-ink text-left text-xs uppercase">
                <th className="py-1.5 pr-2">Photo</th>
                <th className="py-1.5 pr-2">Product / 1688 link</th>
                <th className="py-1.5 pr-2">Variant</th>
                <th className="py-1.5 pr-2 text-right">Qty</th>
                <th className="py-1.5 pr-2 text-right">Unit</th>
                <th className="py-1.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className="border-b border-line align-top">
                  <td className="py-2 pr-2">
                    <div className="relative h-16 w-16 overflow-hidden rounded bg-gray-100">
                      <ProductImage src={it.image} alt="" fill sizes="64px" className="object-cover" />
                    </div>
                  </td>
                  <td className="py-2 pr-2">
                    <p className="line-clamp-2">{it.title}</p>
                    <p className="break-all text-xs text-blue-700">{it.sourceUrl}</p>
                  </td>
                  <td className="py-2 pr-2">{it.skuLabel || "—"}</td>
                  <td className="py-2 pr-2 text-right font-bold">{it.quantity}</td>
                  <td className="py-2 pr-2 text-right">{cny(it.unitCny)}</td>
                  <td className="py-2 text-right">{cny(it.unitCny * it.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      <p className="border-t-2 border-ink pt-2 text-right text-lg font-bold">
        {totalQty} pcs · {cny(totalCny)}
      </p>
      {order.note ? <p className="rounded bg-amber-50 p-2 text-sm">Customer note: {order.note}</p> : null}
    </div>
  );
}
