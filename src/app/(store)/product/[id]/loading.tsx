export default function Loading() {
  return (
    <div className="px-3 py-4 md:px-5">
      <div className="rounded-xl bg-white p-3 ring-1 ring-line md:p-5">
        <div className="h-5 w-3/4 animate-pulse rounded bg-gray-200" />
        <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
          <div className="aspect-square animate-pulse rounded-lg bg-gray-200" />
          <div className="space-y-3">
            <div className="h-16 animate-pulse rounded-lg bg-gray-100" />
            <div className="h-10 w-2/3 animate-pulse rounded bg-gray-100" />
            <div className="h-48 animate-pulse rounded-lg bg-gray-100" />
          </div>
        </div>
      </div>
    </div>
  );
}
