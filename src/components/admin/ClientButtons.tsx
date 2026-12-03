"use client";

import { useState } from "react";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
      className="rounded-md bg-[#25d366] px-3 py-2 text-sm font-semibold text-white hover:opacity-90"
    >
      {done ? "✓ Copied" : label}
    </button>
  );
}

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-md bg-ink px-3 py-2 text-sm font-semibold text-white">
      🖨️ Print / Save PDF
    </button>
  );
}
