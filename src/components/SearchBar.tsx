"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { parseOfferId } from "@/lib/link-parser";

export function SearchBar() {
  const router = useRouter();
  const params = useSearchParams();
  const [value, setValue] = useState(params.get("q") ?? "");
  const [uploading, startUpload] = useTransition();
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = value.trim();
    if (!q) return;
    const offerId = parseOfferId(q); // pasted 1688 link → straight to the product
    router.push(offerId ? `/product/${offerId}` : `/search?q=${encodeURIComponent(q)}`);
  }

  function onImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    startUpload(async () => {
      const body = new FormData();
      body.append("image", file);
      const res = await fetch("/api/image-search", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !data.url) return setError(data.error || "Image search failed");
      router.push(data.url);
    });
  }

  return (
    <form onSubmit={submit} className="relative flex w-full items-center" role="search">
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search products or paste a 1688 link"
        className="h-10 w-full rounded-l-md border border-r-0 border-brand bg-white pl-3 pr-10 text-sm outline-none focus:ring-2 focus:ring-brand/20"
        aria-label="Search products"
        enterKeyHint="search"
      />
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        className="absolute right-14 flex h-8 w-8 items-center justify-center rounded text-muted hover:text-brand"
        title="Search by image"
        aria-label="Search by image"
        disabled={uploading}
      >
        {uploading ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M4 8h3l2-3h6l2 3h3v11H4z" strokeLinejoin="round" />
            <circle cx="12" cy="13" r="3.5" />
          </svg>
        )}
      </button>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={onImage} />
      <button type="submit" className="h-10 shrink-0 rounded-r-md bg-brand px-4 text-white hover:bg-brand-dark" aria-label="Search">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
      </button>
      {error ? <p className="absolute top-11 left-0 rounded bg-red-50 px-2 py-1 text-xs text-red-700">{error}</p> : null}
    </form>
  );
}
