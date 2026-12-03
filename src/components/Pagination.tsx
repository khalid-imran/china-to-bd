import Link from "next/link";

export function Pagination({
  page,
  total,
  pageSize,
  makeHref,
}: {
  page: number;
  total: number;
  pageSize: number;
  makeHref: (page: number) => string;
}) {
  const last = Math.min(50, Math.max(1, Math.ceil(total / pageSize)));
  if (last <= 1) return null;
  const pages = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, last])]
    .filter((p) => p >= 1 && p <= last)
    .sort((a, b) => a - b);

  const btn = "min-w-9 rounded-md px-3 py-2 text-sm ring-1 ring-line bg-white hover:ring-brand";
  return (
    <nav className="mt-6 flex flex-wrap items-center justify-center gap-1.5" aria-label="Pagination">
      {page > 1 ? (
        <Link className={btn} href={makeHref(page - 1)}>
          ‹ Prev
        </Link>
      ) : null}
      {pages.map((p, i) => (
        <span key={p} className="contents">
          {i > 0 && p - pages[i - 1] > 1 ? <span className="px-1 text-muted">…</span> : null}
          {p === page ? (
            <span className={`${btn} bg-brand text-white ring-brand`} aria-current="page">
              {p}
            </span>
          ) : (
            <Link className={btn} href={makeHref(p)}>
              {p}
            </Link>
          )}
        </span>
      ))}
      {page < last ? (
        <Link className={btn} href={makeHref(page + 1)}>
          Next ›
        </Link>
      ) : null}
    </nav>
  );
}
