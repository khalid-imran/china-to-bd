import type { Metadata, Viewport } from "next";
import { getSettings } from "@/lib/queries";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: `${s.siteName} — ${s.tagline}`, template: `%s | ${s.siteName}` },
    description: `Buy wholesale products from China (1688) with delivery across Bangladesh. ${s.tagline}.`,
    metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
  };
}

export const viewport: Viewport = {
  themeColor: "#e3262f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
