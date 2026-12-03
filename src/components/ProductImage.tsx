import Image, { type ImageProps } from "next/image";

/**
 * next/image wrapper: 1688 CDN images are resized + converted to AVIF/WebP by Next.js.
 * Local sample (mock) SVGs are served as-is.
 */
export function ProductImage({ src, alt, ...rest }: Omit<ImageProps, "src"> & { src: string }) {
  const local = src.startsWith("/mock-img") || src.endsWith(".svg");
  return <Image src={src || "/placeholder.svg"} alt={alt} unoptimized={local} {...rest} />;
}
