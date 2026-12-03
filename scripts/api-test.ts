// Check your API key and see how the provider's data maps into our product format.
// Does NOT touch the database.
// Usage: npm run api:test -- "handbag"            (search + first product detail)
//        npm run api:test -- 928951972217          (one product by 1688 offer id)
import "dotenv/config";
import { getProvider } from "@/lib/products/provider";

async function main() {
  const arg = process.argv.slice(2).join(" ").trim() || "handbag";
  const provider = getProvider();
  console.log(`Provider: ${provider.name}\n`);

  let id = /^\d{6,16}$/.test(arg) ? arg : "";
  if (!id) {
    const t = Date.now();
    const res = await provider.search({ keyword: arg, page: 1, pageSize: 10 });
    console.log(`Search "${arg}" → ${res.items.length} items of ${res.total} (${Date.now() - t} ms)`);
    for (const p of res.items.slice(0, 5)) console.log(`  ${p.id}  ¥${p.priceCny}  sold ${p.sold}  ${p.title.slice(0, 70)}`);
    id = res.items[0]?.id ?? "";
  }
  if (!id) return console.log("No product to inspect.");

  const t = Date.now();
  const d = await provider.getProduct(id);
  console.log(`\nDetail ${id} (${Date.now() - t} ms):`);
  if (!d) return console.log("  not found");
  console.log({
    title: d.title,
    priceCny: d.priceCny,
    priceTiers: d.priceTiers,
    minOrderQty: d.minOrderQty,
    weightKg: d.weightKg,
    images: d.images.length,
    props: d.props.map((p) => `${p.name} (${p.values.length})`),
    skus: d.skus.length,
    firstSku: d.skus[0],
    vendor: d.vendorName,
  });
}

main().catch((err) => {
  console.error("✖", err.message);
  process.exit(1);
});
