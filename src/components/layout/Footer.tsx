import Link from "next/link";
import { getSettings } from "@/lib/queries";

export async function Footer() {
  const s = await getSettings();
  const year = new Date().getFullYear();
  return (
    <footer className="mt-10 border-t border-line bg-white">
      <div className="mx-auto grid max-w-[1600px] gap-8 px-5 py-8 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-lg font-extrabold">{s.siteName}</p>
          <p className="mt-1 text-muted">{s.tagline}</p>
        </div>
        <div>
          <p className="mb-2 font-semibold">Contact</p>
          <ul className="space-y-1 text-muted">
            {s.addressBd ? <li>📍 Bangladesh: {s.addressBd}</li> : null}
            {s.addressCn ? <li>🏭 China: {s.addressCn}</li> : null}
            {s.phone ? <li>📞 {s.phone}</li> : null}
            {s.email ? <li>✉️ {s.email}</li> : null}
          </ul>
        </div>
        <div>
          <p className="mb-2 font-semibold">Customer</p>
          <ul className="space-y-1 text-muted">
            <li>
              <Link href="/account/orders" className="hover:text-brand">
                My orders
              </Link>
            </li>
            <li>
              <Link href="/cart" className="hover:text-brand">
                Cart
              </Link>
            </li>
            <li>
              <Link href="/how-to-order" className="hover:text-brand">
                How to order
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-2 font-semibold">Shipping</p>
          <p className="text-muted">
            By air: ৳{s.airRatePerKg} / ৳{s.airRateSpecialPerKg} per kg
            <br />
            By sea: ৳{s.seaRatePerKg} / ৳{s.seaRateSpecialPerKg} per kg (min {s.seaMinKg} kg)
          </p>
        </div>
      </div>
      <p className="border-t border-line py-4 text-center text-xs text-muted">
        © {year} {s.siteName}. All rights reserved.
      </p>
      {s.whatsapp ? (
        <a
          href={`https://wa.me/${s.whatsapp.replace(/[^\d]/g, "").replace(/^0/, "880")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="no-print fixed bottom-4 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#25d366] text-2xl text-white shadow-lg"
          aria-label="Chat on WhatsApp"
        >
          💬
        </a>
      ) : null}
    </footer>
  );
}
