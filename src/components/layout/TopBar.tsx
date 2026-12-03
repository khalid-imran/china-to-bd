import Link from "next/link";
import { getSettings } from "@/lib/queries";

const waLink = (n: string) => `https://wa.me/${n.replace(/[^\d]/g, "").replace(/^0/, "880")}`;

/** Thin info strip above the header (desktop only). */
export async function TopBar() {
  const s = await getSettings();
  return (
    <div className="hidden bg-ink text-[12px] text-white/80 md:block">
      <div className="flex items-center gap-5 px-5 py-1.5">
        <span>China → Bangladesh · Wholesale from 1688 · ✈️ Air 7–14 days · 🚢 Sea 30–45 days</span>
        <span className="ml-auto flex items-center gap-4">
          {s.phone ? <a href={`tel:${s.phone}`} className="hover:text-white">📞 {s.phone}</a> : null}
          {s.whatsapp ? (
            <a href={waLink(s.whatsapp)} target="_blank" rel="noopener noreferrer" className="hover:text-white">
              💬 WhatsApp
            </a>
          ) : null}
          <Link href="/how-to-order" className="hover:text-white">
            How to order
          </Link>
          <Link href="/account/orders" className="hover:text-white">
            Track order
          </Link>
        </span>
      </div>
    </div>
  );
}
