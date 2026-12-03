import type { Metadata } from "next";
import { CheckoutForm } from "@/components/cart/CheckoutForm";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/queries";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const [session, settings] = await Promise.all([requireUser("/checkout"), getSettings()]);
  return (
    <div className="px-3 py-4 md:px-5">
      <h1 className="mb-3 text-xl font-bold">Checkout</h1>
      <CheckoutForm
        defaultName={session.name}
        advancePercent={settings.advancePercent}
        rates={{ AIR: settings.airRatePerKg, SEA: settings.seaRatePerKg }}
        seaMinKg={settings.seaMinKg}
      />
    </div>
  );
}
