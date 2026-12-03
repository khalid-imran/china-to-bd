import { GridSkeleton } from "@/components/ProductCard";

export default function Loading() {
  return (
    <div className="px-3 py-4 md:px-5">
      <div className="mb-3 h-7 w-48 animate-pulse rounded bg-gray-200" />
      <GridSkeleton count={15} />
    </div>
  );
}
