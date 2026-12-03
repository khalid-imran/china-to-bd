import { saveSettings } from "@/actions/admin";
import { ActionForm } from "@/components/admin/ActionForm";
import { getSettings } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const s = await getSettings();
  const input = "mt-1 w-full rounded-md border border-line px-3 py-2 text-sm";
  const field = (name: keyof typeof s, label: string, opts: { type?: string; step?: string; hint?: string } = {}) => (
    <label className="text-sm">
      {label}
      <input name={name} type={opts.type ?? "text"} step={opts.step} defaultValue={String(s[name] ?? "")} className={input} />
      {opts.hint ? <span className="mt-0.5 block text-xs text-muted">{opts.hint}</span> : null}
    </label>
  );

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl font-bold">Settings</h1>
      <ActionForm action={saveSettings} submitLabel="Save settings" className="space-y-5">
        <section className="rounded-xl bg-white p-4 ring-1 ring-line">
          <h2 className="mb-3 font-semibold">Pricing</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {field("cnyRate", "1 CNY = ? BDT", { type: "number", step: "0.001", hint: "Exchange rate your China partner charges" })}
            {field("markupPercent", "Markup %", { type: "number", step: "0.01", hint: "Added on top of the converted price" })}
            {field("advancePercent", "Pay now %", { type: "number", hint: "Share of product price paid at checkout" })}
            {field("minOrderBdt", "Minimum order ৳", { type: "number" })}
          </div>
          <p className="mt-3 rounded-md bg-gray-50 p-2 text-xs text-muted">
            Selling price = CNY price × rate × (1 + markup%). Example: ¥10 → ৳{Math.ceil(10 * s.cnyRate * (1 + s.markupPercent / 100))}
          </p>
        </section>

        <section className="rounded-xl bg-white p-4 ring-1 ring-line">
          <h2 className="mb-3 font-semibold">Shipping rates (per kg)</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {field("airRatePerKg", "Air — regular ৳", { type: "number" })}
            {field("airRateSpecialPerKg", "Air — special ৳", { type: "number", hint: "Electronics, cosmetics, branded" })}
            <span />
            {field("seaRatePerKg", "Sea — regular ৳", { type: "number" })}
            {field("seaRateSpecialPerKg", "Sea — special ৳", { type: "number" })}
            {field("seaMinKg", "Sea minimum kg", { type: "number" })}
          </div>
          <label className="mt-3 block text-sm">
            Shipping notice (shown on every product page)
            <textarea name="shippingNotice" rows={3} defaultValue={s.shippingNotice ?? ""} className={input} />
          </label>
        </section>

        <section className="rounded-xl bg-white p-4 ring-1 ring-line">
          <h2 className="mb-3 font-semibold">Payments & contact</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {field("bkashNumber", "bKash number")}
            {field("nagadNumber", "Nagad number")}
            {field("phone", "Phone")}
            {field("whatsapp", "WhatsApp")}
            {field("email", "Email")}
            <span />
            {field("addressBd", "Bangladesh office address")}
            {field("addressCn", "China warehouse address")}
          </div>
        </section>

        <section className="rounded-xl bg-white p-4 ring-1 ring-line">
          <h2 className="mb-3 font-semibold">Store</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {field("siteName", "Store name")}
            {field("tagline", "Tagline")}
          </div>
        </section>
      </ActionForm>
    </div>
  );
}
