import { CartProvider } from "@/components/cart/CartProvider";
import { CategorySidebar } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { TopBar } from "@/components/layout/TopBar";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <TopBar />
      <Header />
      {/* Category bar pinned to the left edge; content fills the rest (capped for very wide screens). */}
      <div className="flex">
        <CategorySidebar />
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1600px]">{children}</div>
        </main>
      </div>
      <Footer />
    </CartProvider>
  );
}
