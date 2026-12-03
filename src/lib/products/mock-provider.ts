// Built-in sample catalogue so the whole site works before you buy an API key.
// Set PRODUCT_PROVIDER=mock in .env. Images are generated SVGs (see /mock-img route).
import type { ProductDetail, ProductProp, ProductProvider, ProductSku, ProductSummary, SearchParams, SearchResult } from "./types";
import { MAP_VERSION, sourceUrlFor } from "./types";

type Theme = { key: string; words: string[]; nouns: string[]; price: [number, number]; weight: [number, number] };

const THEMES: Theme[] = [
  { key: "winter", words: ["Thick", "Fleece-lined", "Hooded", "Warm", "Oversized"], nouns: ["Winter Jacket", "Puffer Coat", "Knit Sweater", "Cardigan", "Down Vest"], price: [45, 220], weight: [0.5, 1.4] },
  { key: "dress", words: ["Elegant", "Korean Style", "Slim-fit", "Floral", "Casual"], nouns: ["Women's Dress", "Maxi Skirt", "Blouse", "Two-piece Set", "Knit Dress"], price: [25, 120], weight: [0.2, 0.6] },
  { key: "men", words: ["Classic", "Business", "Streetwear", "Cotton", "Slim"], nouns: ["Men's Shirt", "Polo T-Shirt", "Chino Pants", "Denim Jacket", "Hoodie"], price: [20, 110], weight: [0.25, 0.8] },
  { key: "bag", words: ["Leather", "Large Capacity", "Mini", "Crossbody", "Vintage"], nouns: ["Handbag", "Tote Bag", "Backpack", "Shoulder Bag", "Wallet"], price: [18, 160], weight: [0.3, 1.1] },
  { key: "shoe", words: ["Breathable", "Thick-sole", "Lightweight", "Leather", "Running"], nouns: ["Sneakers", "Loafers", "High Heels", "Sandals", "Boots"], price: [35, 180], weight: [0.6, 1.3] },
  { key: "watch", words: ["Waterproof", "Luxury", "Minimalist", "Digital", "Steel"], nouns: ["Men's Watch", "Women's Watch", "Smart Watch", "Sports Watch", "Quartz Watch"], price: [15, 260], weight: [0.1, 0.3] },
  { key: "jewelry", words: ["Gold-plated", "Pearl", "Silver", "Zircon", "Vintage"], nouns: ["Necklace", "Earrings", "Bracelet", "Ring Set", "Anklet"], price: [3, 60], weight: [0.02, 0.1] },
  { key: "beauty", words: ["Moisturizing", "Long-lasting", "Matte", "Natural", "Travel"], nouns: ["Lipstick Set", "Face Serum", "Makeup Brush Kit", "Eye Shadow Palette", "Lip Balm"], price: [4, 70], weight: [0.05, 0.4] },
  { key: "baby", words: ["Soft Cotton", "Cartoon", "Warm", "Anti-slip", "Newborn"], nouns: ["Baby Romper", "Kids Jacket", "Toddler Shoes", "Baby Blanket", "Kids Pajamas"], price: [12, 90], weight: [0.15, 0.6] },
  { key: "phone", words: ["Fast Charging", "Magnetic", "Shockproof", "Wireless", "Transparent"], nouns: ["Phone Case", "Charger", "Power Bank", "Earbuds", "Phone Holder"], price: [5, 120], weight: [0.05, 0.4] },
  { key: "home", words: ["Stainless Steel", "Foldable", "Non-stick", "Multi-purpose", "Space-saving"], nouns: ["Kitchen Rack", "Storage Box", "Frying Pan", "Knife Set", "Water Bottle"], price: [8, 140], weight: [0.3, 2.0] },
  { key: "sport", words: ["Quick-dry", "Adjustable", "High-elastic", "Pro", "Portable"], nouns: ["Yoga Pants", "Resistance Bands", "Gym Bag", "Jump Rope", "Sports Bra"], price: [9, 95], weight: [0.1, 0.9] },
  { key: "office", words: ["Ergonomic", "Colorful", "Refillable", "Compact", "Premium"], nouns: ["Gel Pen Set", "Notebook", "Desk Organizer", "Stapler", "Sticky Notes"], price: [2, 45], weight: [0.05, 0.7] },
  { key: "toy", words: ["Educational", "Remote Control", "Plush", "Building", "Musical"], nouns: ["Toy Car", "Building Blocks", "Teddy Bear", "Puzzle", "Doll House"], price: [10, 150], weight: [0.2, 1.5] },
  { key: "glasses", words: ["Anti-blue Light", "Polarized", "Retro", "Round", "Photochromic"], nouns: ["Sunglasses", "Eyeglass Frame", "Reading Glasses", "Kids Glasses", "Sports Goggles"], price: [6, 80], weight: [0.03, 0.15] },
  { key: "electronic", words: ["Mini", "Rechargeable", "Smart", "LED", "Bluetooth"], nouns: ["Desk Fan", "Speaker", "Night Light", "Hair Trimmer", "Projector"], price: [20, 300], weight: [0.2, 1.8] },
];

const COLORS = ["Black", "White", "Beige", "Pink", "Blue", "Green", "Grey", "Red"];
const SIZES = ["S", "M", "L", "XL", "XXL"];
const PER_THEME = 36;

// Small deterministic PRNG so the same id always produces the same product.
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const round2 = (n: number) => Math.round(n * 100) / 100;

function makeSummary(theme: Theme, themeIndex: number, i: number): ProductSummary {
  const id = String(700000000000 + themeIndex * 1000 + i);
  const r = rng(hash(id));
  const word = theme.words[Math.floor(r() * theme.words.length)];
  const noun = theme.nouns[Math.floor(r() * theme.nouns.length)];
  const year = r() > 0.5 ? "2026 New" : "Hot Selling";
  return {
    id,
    title: `${year} ${word} ${noun} — Factory Wholesale`,
    mainImage: `/mock-img/${id}`,
    priceCny: round2(theme.price[0] + r() * (theme.price[1] - theme.price[0])),
    sold: Math.floor(r() * 9000),
    vendorId: `vendor-${theme.key}-${i % 6}`,
    vendorName: `Guangzhou ${theme.key[0].toUpperCase()}${theme.key.slice(1)} Factory ${(i % 6) + 1}`,
    sourceUrl: sourceUrlFor(id),
    weightKg: round2(theme.weight[0] + r() * (theme.weight[1] - theme.weight[0])),
    minOrderQty: 1,
  };
}

const CATALOGUE: { theme: Theme; item: ProductSummary }[] = THEMES.flatMap((theme, t) =>
  Array.from({ length: PER_THEME }, (_, i) => ({ theme, item: makeSummary(theme, t, i) })),
);
const BY_ID = new Map(CATALOGUE.map((c) => [c.item.id, c]));

function matches(keyword: string) {
  const words = keyword.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = CATALOGUE.filter(({ theme, item }) => {
    const hay = `${theme.key} ${item.title}`.toLowerCase();
    return words.some(
      (w) => w.includes(theme.key) || hay.includes(w) || (w.length > 3 && hay.includes(w.slice(0, -1))),
    );
  });
  if (hits.length) return hits.map((h) => h.item);
  // Unknown keyword: return a stable "random" slice so the page is never empty.
  const r = rng(hash(keyword));
  return [...CATALOGUE].sort(() => r() - 0.5).slice(0, 48).map((c) => c.item);
}

export class MockProvider implements ProductProvider {
  readonly name = "mock";

  async search({ keyword, imageUrl, page, pageSize }: SearchParams): Promise<SearchResult> {
    const all = matches(keyword || imageUrl || "popular");
    const start = (page - 1) * pageSize;
    return { total: all.length, items: all.slice(start, start + pageSize) };
  }

  async getProduct(id: string): Promise<ProductDetail | null> {
    const entry = BY_ID.get(id);
    if (!entry) return null;
    const { item, theme } = entry;
    const r = rng(hash(`detail-${id}`));

    const colorCount = 2 + Math.floor(r() * 4);
    const colorStart = Math.floor(r() * 3);
    const colors = COLORS.slice(colorStart, colorStart + colorCount).map((name, i) => ({
      vid: `c${i}`,
      name,
      image: `/mock-img/${id}-${i}`,
    }));
    const hasSize = !["watch", "jewelry", "beauty", "phone", "home", "office", "toy", "glasses", "electronic"].includes(theme.key);
    const sizes = hasSize ? SIZES.slice(0, 3 + Math.floor(r() * 3)).map((name, i) => ({ vid: `s${i}`, name })) : [];

    const props: ProductProp[] = [{ pid: "color", name: "Color", values: colors }];
    if (sizes.length) props.push({ pid: "size", name: "Size", values: sizes });

    const skus: ProductSku[] = colors.flatMap((c) =>
      (sizes.length ? sizes : [null]).map((s) => ({
        id: `${id}-${c.vid}${s ? `-${s.vid}` : ""}`,
        props: s ? { color: c.vid, size: s.vid } : ({ color: c.vid } as Record<string, string>),
        priceCny: item.priceCny,
        stock: Math.floor(r() * 900) + (r() > 0.1 ? 20 : 0),
      })),
    );

    return {
      ...item,
      images: [item.mainImage, ...colors.map((c) => c.image!)].slice(0, 6),
      props,
      skus,
      priceTiers: [
        { minQty: 1, priceCny: item.priceCny },
        { minQty: 50, priceCny: round2(item.priceCny * 0.94) },
        { minQty: 200, priceCny: round2(item.priceCny * 0.88) },
      ],
      specs: [
        { name: "Material", value: ["Cotton", "Polyester", "PU Leather", "Alloy", "ABS Plastic"][Math.floor(r() * 5)] },
        { name: "Origin", value: "Guangdong, China" },
        { name: "Style", value: theme.words[0] },
      ],
      vendorScore: Math.round((4 + r()) * 10) / 10,
      mapVersion: MAP_VERSION,
    };
  }
}
