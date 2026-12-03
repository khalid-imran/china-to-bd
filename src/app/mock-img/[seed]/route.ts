// Generated placeholder product images for the mock provider (no external requests).
// Same order as THEMES in src/lib/products/mock-provider.ts
const ICONS = ["🧥", "👗", "👔", "👜", "👟", "⌚", "💍", "💄", "🍼", "📱", "🍳", "🏋️", "📎", "🧸", "🕶️", "🔌"];

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export async function GET(_req: Request, { params }: { params: Promise<{ seed: string }> }) {
  const { seed } = await params;
  const [id, variant] = seed.split("-");
  const h = hash(id);
  const theme = Math.floor((Number(id) % 100000) / 1000) % ICONS.length;
  const hue = (h % 360 + Number(variant ?? 0) * 47) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 70% 92%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360} 65% 80%)"/></linearGradient></defs>
<rect width="400" height="400" fill="url(#g)"/>
<circle cx="200" cy="190" r="110" fill="hsl(${hue} 60% 97%)" opacity=".7"/>
<text x="200" y="230" font-size="130" text-anchor="middle">${ICONS[theme]}</text>
<text x="200" y="365" font-family="Arial,sans-serif" font-size="20" fill="hsl(${hue} 40% 30%)" text-anchor="middle">SAMPLE ${variant ? `· ${Number(variant) + 1}` : ""}</text>
</svg>`;
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
