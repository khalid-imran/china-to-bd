import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md px-4 py-20 text-center">
      <p className="text-5xl">🔍</p>
      <h1 className="mt-3 text-xl font-bold">Page not found</h1>
      <p className="mt-1 text-muted">This product or page doesn&apos;t exist anymore.</p>
      <Link href="/" className="mt-5 inline-block rounded-md bg-brand px-5 py-2 text-sm font-semibold text-white">
        Go to homepage
      </Link>
    </div>
  );
}
