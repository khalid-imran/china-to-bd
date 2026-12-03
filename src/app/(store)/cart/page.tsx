import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="px-3 py-4 md:px-5">
      <h1 className="mb-3 text-xl font-bold">Your cart</h1>
      <CartView />
    </div>
  );
}
