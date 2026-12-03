import type { Metadata } from "next";
import { bdt } from "@/lib/format";
import { getSettings } from "@/lib/queries";

export const metadata: Metadata = { title: "How to order" };

export default async function HowToOrderPage() {
  const s = await getSettings();
  const steps = [
    ["🔎", "Find a product", "Search by name, paste a 1688 link, or upload a photo to find similar products."],
    ["🎨", "Choose variants", "Pick colour, size and quantity. Buying more of one product lowers the unit price."],
    ["💳", "Pay the product price", `Pay ${s.advancePercent}% of the product price with bKash or Nagad and submit the Transaction ID.`],
    ["🛒", "We buy in China", "Our China team buys from the supplier and collects it at our warehouse, where it is weighed."],
    ["✈️", "Shipping to Bangladesh", `By air (৳${s.airRatePerKg}–${s.airRateSpecialPerKg}/kg, 7–14 days) or by sea (৳${s.seaRatePerKg}–${s.seaRateSpecialPerKg}/kg, 30–45 days).`],
    ["🚚", "Pay shipping & receive", "When it arrives, pay the shipping charge by weight and we deliver to your door."],
  ];
  return (
    <div className="mx-auto max-w-3xl px-3 py-6">
      <h1 className="text-2xl font-bold">How to order</h1>
      <p className="mt-1 text-muted">কীভাবে অর্ডার করবেন — ৬টি সহজ ধাপ</p>
      <ol className="mt-5 space-y-3">
        {steps.map(([icon, title, text], i) => (
          <li key={title} className="flex gap-4 rounded-xl bg-white p-4 ring-1 ring-line">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xl">{icon}</span>
            <div>
              <p className="font-semibold">
                {i + 1}. {title}
              </p>
              <p className="text-sm text-muted">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      {s.minOrderBdt > 0 ? <p className="mt-4 text-sm text-muted">Minimum order: {bdt(s.minOrderBdt)}</p> : null}
    </div>
  );
}
