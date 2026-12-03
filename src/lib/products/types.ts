// Normalized product shapes used everywhere in the app.
// Every provider (mock, Otapi/RapidAPI, official 1688, ...) converts its own
// response into these types, so the UI never depends on a specific API.

/** Small shape used in grids and search results. */
export interface ProductSummary {
  id: string; // 1688 offer id (digits only)
  title: string;
  titleOriginal?: string;
  mainImage: string;
  priceCny: number; // lowest unit price in CNY
  sold: number;
  vendorId?: string;
  vendorName?: string;
  sourceUrl: string; // https://detail.1688.com/offer/<id>.html
  weightKg?: number; // estimated weight per unit
  minOrderQty: number;
  // Admin overrides (from the products table, not the API)
  fixedPriceBdt?: number;
  markupPercent?: number;
  isFeatured?: boolean;
}

export interface PropValue {
  vid: string;
  name: string;
  image?: string;
}

/** A configurable property, e.g. Color or Size. */
export interface ProductProp {
  pid: string;
  name: string;
  values: PropValue[];
}

/** A purchasable variant (one combination of prop values). */
export interface ProductSku {
  id: string;
  props: Record<string, string>; // pid → vid
  priceCny: number;
  stock: number; // -1 = unknown (the API didn't report stock)
}

/** Wholesale price tier: buy at least `minQty` (all variants combined) to get `priceCny`. */
export interface PriceTier {
  minQty: number;
  priceCny: number;
}

export interface ProductDetail extends ProductSummary {
  images: string[];
  props: ProductProp[];
  skus: ProductSku[];
  priceTiers: PriceTier[];
  specs: { name: string; value: string }[];
  vendorScore?: number;
  videoUrl?: string;
  /** true = only search-result data is known (API unreachable / offline mode): no variants yet. */
  partial?: boolean;
  /** Version of the provider mapping that produced this record (older records get refreshed). */
  mapVersion?: number;
}

export const MAP_VERSION = 2;

export interface SearchParams {
  keyword?: string;
  imageUrl?: string;
  page: number; // 1-based
  pageSize: number;
}

export interface SearchResult {
  total: number;
  items: ProductSummary[];
}

export interface ProductProvider {
  readonly name: string;
  search(params: SearchParams): Promise<SearchResult>;
  getProduct(id: string): Promise<ProductDetail | null>;
}

export function sourceUrlFor(offerId: string) {
  return `https://detail.1688.com/offer/${offerId}.html`;
}
