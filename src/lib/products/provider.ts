import { MockProvider } from "./mock-provider";
import { OtapiProvider } from "./otapi-provider";
import type { ProductProvider } from "./types";

let instance: ProductProvider | undefined;

/**
 * Offline = never call the API; serve only what is already saved in MySQL.
 * Happens when PROVIDER_OFFLINE=1 (save quota, demos) or when no API key is set.
 */
export function isOffline() {
  return offlineReason() !== null;
}

/** Why the API is not used right now (null = online). Shown in the admin panel. */
export function offlineReason(): string | null {
  if (/^(1|true|yes)$/i.test(process.env.PROVIDER_OFFLINE ?? "")) return "Offline mode is on (PROVIDER_OFFLINE=1)";
  const name = (process.env.PRODUCT_PROVIDER || "mock").toLowerCase();
  if (name === "otapi" && !process.env.RAPIDAPI_KEY?.trim()) return "No API key (RAPIDAPI_KEY is empty)";
  return null;
}

/** Pick the data source from PRODUCT_PROVIDER. Add new providers here (e.g. TMAPI, official 1688). */
export function getProvider(): ProductProvider {
  if (instance) return instance;
  const name = (process.env.PRODUCT_PROVIDER || "mock").toLowerCase();
  switch (name) {
    case "otapi":
      instance = new OtapiProvider();
      break;
    case "mock":
      instance = new MockProvider();
      break;
    default:
      throw new Error(`Unknown PRODUCT_PROVIDER "${name}". Use "mock" or "otapi".`);
  }
  return instance;
}
