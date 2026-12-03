"use client";

import { useState } from "react";
import { ProductImage } from "@/components/ProductImage";

export function Gallery({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const list = images.length ? images.slice(0, 10) : ["/placeholder.svg"];
  return (
    <div className="flex flex-col-reverse gap-2 md:flex-row">
      <div className="flex gap-2 overflow-x-auto scrollbar-none md:max-h-[460px] md:flex-col md:overflow-y-auto">
        {list.map((src, i) => (
          <button
            key={src + i}
            type="button"
            onClick={() => setActive(i)}
            onMouseEnter={() => setActive(i)}
            className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-gray-100 ring-2 ${i === active ? "ring-brand" : "ring-transparent"}`}
            aria-label={`Image ${i + 1}`}
          >
            <ProductImage src={src} alt="" fill sizes="64px" className="object-cover" />
          </button>
        ))}
      </div>
      <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-gray-100">
        <ProductImage
          src={list[active]}
          alt={title}
          fill
          priority
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 40vw, 480px"
          className="object-contain"
        />
      </div>
    </div>
  );
}
