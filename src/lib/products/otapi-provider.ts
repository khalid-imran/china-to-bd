// Otapi 1688 on RapidAPI — https://rapidapi.com/open-trade-commerce-open-trade-commerce-default/api/otapi-1688
// Endpoints used:
//   GET /BatchSearchItemsFrame?language=en&framePosition=0&frameSize=50&ItemTitle=...&ImageUrl=...
//   GET /BatchGetItemFullInfo?language=en&itemId=abb-<offerId>
// Response format (OTAPI docs): { ErrorCode: "Ok", Result: {...} }
// Run `npm run api:test -- "handbag"` to check the mapping against real responses.
import type {
  PriceTier,
  ProductDetail,
  ProductProp,
  ProductProvider,
  ProductSku,
  ProductSummary,
  SearchParams,
  SearchResult,
} from "./types";
import { MAP_VERSION, sourceUrlFor } from "./types";
import { cleanTitle } from "@/lib/format";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

const OFFER_PREFIX = "abb-";
const toOfferId = (otId: string) => String(otId ?? "").replace(/^abb-/, "");
const num = (v: unknown, fallback = 0) => {
  const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const priceOf = (p: Json) => num(p?.OriginalPrice ?? p?.Price ?? p);
const httpsUrl = (u?: string) => (u ? u.replace(/^\/\//, "https://").replace(/^http:\/\//, "https://") : "");

function featured(item: Json, name: string): string | undefined {
  return (item?.FeaturedValues ?? []).find((f: Json) => f?.Name === name)?.Value;
}

export function mapSummary(item: Json): ProductSummary {
  const id = toOfferId(item.Id);
  const tiers = mapTiers(item);
  // Show the price for the smallest quantity (what a retail customer pays), not the bulk price.
  const price = tiers[0]?.priceCny || priceOf(item.Price) || 0;
  const sold = num(item.Volume) || num(featured(item, "TotalSales")) || num(featured(item, "SalesInLast30Days"));
  return {
    id,
    title: cleanTitle(item.Title || "") || item.OriginalTitle || `1688 item ${id}`,
    titleOriginal: item.OriginalTitle || undefined,
    mainImage: httpsUrl(item.MainPictureUrl || item.Pictures?.[0]?.Url),
    priceCny: price,
    sold,
    vendorId: item.VendorId || undefined,
    vendorName: item.VendorDisplayName || item.VendorName || undefined,
    sourceUrl: item.ExternalItemUrl || item.TaobaoItemUrl || sourceUrlFor(id),
    weightKg: num(item.ActualWeightInfo?.Weight) || num(item.PhysicalParameters?.ProviderApproxWeight) || undefined,
    minOrderQty: Math.max(1, num(item.FirstLotQuantity, 1)),
  };
}

function mapTiers(item: Json): PriceTier[] {
  const ranges: Json[] = item?.QuantityRanges ?? item?.Price?.QuantityRanges ?? [];
  return ranges
    .map((r) => ({ minQty: Math.max(1, num(r.MinQuantity, 1)), priceCny: priceOf(r.Price) }))
    .filter((t) => t.priceCny > 0)
    .sort((a, b) => a.minQty - b.minQty);
}

export function mapDetail(item: Json): ProductDetail {
  const summary = mapSummary(item);

  // Configurable attributes (Color, Size, ...) grouped by property id.
  // SKUs may refer to them by id ("1627207"/"28326") OR by the original Chinese
  // name/value ("颜色"/"菱格白色"), so remember every alias.
  const propMap = new Map<string, ProductProp>();
  const pidAlias = new Map<string, string>(); // any name → pid
  const vidAlias = new Map<string, Map<string, string>>(); // pid → (any value name → vid)
  const specs: { name: string; value: string }[] = [];
  for (const a of item.Attributes ?? []) {
    if (a.IsConfigurator) {
      const pid = String(a.Pid);
      if (!propMap.has(pid)) {
        propMap.set(pid, { pid, name: a.PropertyName || a.OriginalPropertyName || "Option", values: [] });
        vidAlias.set(pid, new Map());
      }
      for (const k of [a.Pid, a.PropertyName, a.OriginalPropertyName]) if (k) pidAlias.set(String(k), pid);
      const prop = propMap.get(pid)!;
      const vid = String(a.Vid);
      for (const k of [a.Vid, a.Value, a.ValueAlias, a.OriginalValue, a.OriginalValueAlias]) if (k) vidAlias.get(pid)!.set(String(k), vid);
      if (!prop.values.some((v) => v.vid === vid)) {
        prop.values.push({
          vid,
          name: a.ValueAlias || a.Value || a.OriginalValue || vid,
          image: httpsUrl(a.ImageUrl || a.MiniImageUrl) || undefined,
        });
      }
    } else if (a.PropertyName && (a.Value || a.OriginalValue)) {
      specs.push({ name: a.PropertyName, value: a.Value || a.OriginalValue });
    }
  }

  let skus: ProductSku[] = (item.ConfiguredItems ?? []).map((c: Json) => {
    const props: Record<string, string> = {};
    for (const x of c.Configurators ?? []) {
      const rawPid = String(x.Pid);
      const pid = pidAlias.get(rawPid) ?? rawPid;
      const rawVid = String(x.Vid);
      const vid = vidAlias.get(pid)?.get(rawVid) ?? rawVid;
      props[pid] = vid;
      // SKU uses a property/value we didn't see in Attributes → add it so it can be selected.
      if (!propMap.has(pid)) {
        propMap.set(pid, { pid, name: rawPid, values: [] });
        vidAlias.set(pid, new Map());
      }
      const prop = propMap.get(pid)!;
      if (!prop.values.some((v) => v.vid === vid)) prop.values.push({ vid, name: rawVid });
    }
    return {
      id: String(c.Id),
      props,
      priceCny: priceOf(c.Price) || summary.priceCny,
      stock: num(c.Quantity, 0),
    };
  });
  // Some offers report 0 for every SKU (stock not provided) → treat as unknown, don't block ordering.
  if (skus.length && skus.every((s) => s.stock <= 0)) skus = skus.map((s) => ({ ...s, stock: -1 }));

  const images = (item.Pictures ?? [])
    .map((p: Json) => httpsUrl(p.Large?.Url && !/_100x100/.test(p.Large.Url) ? p.Large.Url : p.Url))
    .filter(Boolean);

  return {
    ...summary,
    images: images.length ? images : [summary.mainImage],
    props: [...propMap.values()],
    skus,
    priceTiers: mapTiers(item),
    specs: specs.slice(0, 20),
    vendorScore: num(item.VendorScore) || undefined,
    videoUrl: httpsUrl(item.Videos?.[0]?.Url) || undefined,
    mapVersion: MAP_VERSION,
  };
}

export class OtapiProvider implements ProductProvider {
  readonly name = "otapi";
  private key = process.env.RAPIDAPI_KEY ?? "";
  private host = process.env.RAPIDAPI_HOST || "otapi-1688.p.rapidapi.com";
  private language = process.env.PROVIDER_LANGUAGE || "en";

  private async call(path: string, params: Record<string, string | number | undefined>): Promise<Json> {
    if (!this.key) throw new Error("RAPIDAPI_KEY is missing. Add it to .env or set PRODUCT_PROVIDER=mock.");
    const qs = new URLSearchParams({ language: this.language });
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") qs.set(k, String(v));
    let res: Response;
    try {
      res = await fetch(`https://${this.host}/${path}?${qs}`, {
        headers: { "x-rapidapi-key": this.key, "x-rapidapi-host": this.host },
        cache: "no-store", // our own DB is the cache
        signal: AbortSignal.timeout(15_000),
      });
    } catch (err) {
      // "fetch failed" hides the real reason (DNS, TLS, firewall, timeout) in err.cause.
      const e = err as Error & { cause?: { code?: string; message?: string } };
      const reason = e.name === "TimeoutError" ? "timed out after 15s" : [e.cause?.code, e.cause?.message ?? e.message].filter(Boolean).join(" ");
      throw new Error(`Could not reach https://${this.host} (${reason}). Check RAPIDAPI_HOST in .env, your internet/VPN, or antivirus HTTPS scanning.`);
    }
    if (!res.ok) throw new Error(`Otapi ${path} HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    if (data?.ErrorCode && data.ErrorCode !== "Ok") {
      if (data.ErrorCode === "NotFound" || data.ErrorCode === "ItemNotFound") return null;
      throw new Error(`Otapi ${path} error ${data.ErrorCode}: ${data.ErrorDescription ?? ""}`);
    }
    return data;
  }

  async search({ keyword, imageUrl, page, pageSize }: SearchParams): Promise<SearchResult> {
    const data = await this.call("BatchSearchItemsFrame", {
      framePosition: (page - 1) * pageSize,
      frameSize: pageSize,
      ItemTitle: keyword,
      ImageUrl: imageUrl,
    });
    const block = data?.Result?.Items?.Items ?? data?.Result?.Items ?? {};
    const content: Json[] = block.Content ?? [];
    return {
      total: num(block.TotalCount, content.length),
      items: content.filter((i) => !i.HasError && i.IsSellAllowed !== false).map(mapSummary),
    };
  }

  async getProduct(id: string): Promise<ProductDetail | null> {
    const data = await this.call("BatchGetItemFullInfo", { itemId: `${OFFER_PREFIX}${id}` });
    const item = data?.Result?.Item;
    if (!item || item.HasError) return null;
    return mapDetail(item);
  }
}
