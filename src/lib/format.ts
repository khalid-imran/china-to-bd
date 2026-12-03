const bdtFormatter = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Dhaka",
});

/** ৳1,25,000 style (South-Asian grouping). */
export const bdt = (n: number) => `৳${bdtFormatter.format(Math.round(n))}`;
export const cny = (n: number) => `¥${n.toFixed(2)}`;
export const formatDate = (d: Date | string) => dateFormatter.format(typeof d === "string" ? new Date(d) : d);

export function compactNumber(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  return String(n);
}

/**
 * Clean 1688 machine-translated titles: drop tags like "(Wholesale)", "(Cross-border trading)",
 * "(Physicals)" anywhere in the title, plus leftover commas/spaces. Keeps size info like "(M-8XL)".
 */
export function cleanTitle(t: string) {
  return t
    .replace(/[(（【\[]\s*[A-Za-z][A-Za-z\s\-&'/]{0,30}[)）】\]]/g, " ")
    .replace(/\s+([,，、])/g, "$1")
    .replace(/([,，、])(?:\s*[,，、])+/g, "$1")
    .replace(/^[\s,，、]+|[\s,，、]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

/** Bangladeshi mobile number: 01XXXXXXXXX (11 digits). Accepts +880 / 880 prefixes. */
export function normalizeBdPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "").replace(/^880/, "0").replace(/^(?=1)/, "0");
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}
