import Link from "next/link";
import type { ProductSummary } from "@/lib/products/types";
import { bdt, compactNumber } from "@/lib/format";
import { saleBdt, type PriceSettings } from "@/lib/pricing";
import { ProductImage } from "./ProductImage";

export function ProductCard({
  product,
  pricing,
  priority = false,
}: {
  product: ProductSummary;
  pricing: PriceSettings;
  priority?: boolean;
}) {
  return (
    <Link
      href={`/product/${product.id}`}
      prefetch={false}
      className="group flex flex-col overflow-hidden rounded-lg bg-white ring-1 ring-line transition hover:shadow-md hover:ring-brand/40"
    >
      <div className="relative aspect-square bg-gray-100">
        <ProductImage
          src={product.mainImage}
          alt={product.title}
          fill
          priority={priority}
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1536px) 20vw, 240px"
          className="object-cover transition duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <p className="text-base font-bold text-brand">{bdt(saleBdt(product.priceCny, pricing, product))}</p>
        <h3 className="line-clamp-2 text-[13px] leading-snug text-ink">{product.title}</h3>
        {product.sold > 0 ? (
          <p className="mt-auto pt-1 text-[11px] font-medium uppercase tracking-wide text-muted">
            {compactNumber(product.sold)} sold
          </p>
        ) : null}
      </div>
    </Link>
  );
}

export function ProductGrid({
  items,
  pricing,
  priorityCount = 0,
}: {
  items: ProductSummary[];
  pricing: PriceSettings;
  priorityCount?: number;
}) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
      {items.map((p, i) => (
        <ProductCard key={p.id} product={p} pricing={pricing} priority={i < priorityCount} />
      ))}
    </div>
  );
}

export function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-lg bg-white ring-1 ring-line">
          <div className="aspect-square animate-pulse bg-gray-200" />
          <div className="space-y-2 p-2.5">
            <div className="h-4 w-16 animate-pulse rounded bg-gray-200" />
            <div className="h-3 w-full animate-pulse rounded bg-gray-100" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-gray-100" />
          </div>
        </div>
      ))}
    </div>
  );
}
