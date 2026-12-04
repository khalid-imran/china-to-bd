// 1688 photos are big. Their CDN (alicdn) resizes on the fly when a size suffix is added,
// e.g. …/O1CN01abc.jpg → …/O1CN01abc.jpg_400x400.jpg. If the CDN refuses, <ProductImage>
// falls back to the original URL.
const ALICDN = /^https:\/\/[^/]+\.alicdn\.com\/.+\.(jpe?g|png|webp)$/i;

export function sized(src, size) {
    if (!src) return '/placeholder.svg';
    if (!size || !ALICDN.test(src) || /_\d+x\d+\./.test(src)) return src;
    return `${src}_${size}x${size}.jpg`;
}
