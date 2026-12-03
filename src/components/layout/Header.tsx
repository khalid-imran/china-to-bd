import Link from "next/link";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/queries";
import { CartButton } from "@/components/cart/CartButton";
import { SearchBar } from "@/components/SearchBar";

export async function Header() {
  const [settings, session] = await Promise.all([getSettings(), getSession()]);
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-3 py-2.5 md:flex-nowrap md:px-5">
        <Link href="/" className="flex shrink-0 items-center gap-2" aria-label={`${settings.siteName} home`}>
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-lg font-black text-white">
            {settings.siteName.charAt(0)}
          </span>
          <span className="leading-tight">
            <span className="block text-lg font-extrabold tracking-tight text-ink">{settings.siteName}</span>
            <span className="hidden text-[11px] text-muted sm:block">{settings.tagline}</span>
          </span>
        </Link>

        <div className="order-last w-full md:order-none md:mx-auto md:max-w-3xl">
          <Suspense fallback={<div className="h-10 w-full rounded-md border border-brand bg-white" />}>
            <SearchBar />
          </Suspense>
        </div>

        <nav className="ml-auto flex shrink-0 items-center gap-1 text-ink md:ml-0">
          <CartButton />
          {session ? (
            <Link
              href={session.role === "ADMIN" ? "/admin" : "/account/orders"}
              className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-gray-100"
            >
              <UserIcon />
              <span className="max-w-24 truncate">{session.role === "ADMIN" ? "Admin" : session.name.split(" ")[0]}</span>
            </Link>
          ) : (
            <Link href="/login" className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-gray-100">
              <UserIcon />
              Sign in
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}

function UserIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
    </svg>
  );
}
