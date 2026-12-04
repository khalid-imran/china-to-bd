<?php

namespace App\Services\Products;

/**
 * Built-in sample catalogue so the site works before you buy an API key (PRODUCT_PROVIDER=mock).
 * Images are generated SVGs served by the /mock-img/{seed} route.
 */
class MockProvider implements ProductProvider
{
    private const THEMES = [
        ['winter', ['Thick', 'Fleece-lined', 'Hooded', 'Warm', 'Oversized'], ['Winter Jacket', 'Puffer Coat', 'Knit Sweater', 'Cardigan', 'Down Vest'], [45, 220], [0.5, 1.4]],
        ['dress', ['Elegant', 'Korean Style', 'Slim-fit', 'Floral', 'Casual'], ["Women's Dress", 'Maxi Skirt', 'Blouse', 'Two-piece Set', 'Knit Dress'], [25, 120], [0.2, 0.6]],
        ['men', ['Classic', 'Business', 'Streetwear', 'Cotton', 'Slim'], ["Men's Shirt", 'Polo T-Shirt', 'Chino Pants', 'Denim Jacket', 'Hoodie'], [20, 110], [0.25, 0.8]],
        ['bag', ['Leather', 'Large Capacity', 'Mini', 'Crossbody', 'Vintage'], ['Handbag', 'Tote Bag', 'Backpack', 'Shoulder Bag', 'Wallet'], [18, 160], [0.3, 1.1]],
        ['shoe', ['Breathable', 'Thick-sole', 'Lightweight', 'Leather', 'Running'], ['Sneakers', 'Loafers', 'High Heels', 'Sandals', 'Boots'], [35, 180], [0.6, 1.3]],
        ['watch', ['Waterproof', 'Luxury', 'Minimalist', 'Digital', 'Steel'], ["Men's Watch", "Women's Watch", 'Smart Watch', 'Sports Watch', 'Quartz Watch'], [15, 260], [0.1, 0.3]],
        ['jewelry', ['Gold-plated', 'Pearl', 'Silver', 'Zircon', 'Vintage'], ['Necklace', 'Earrings', 'Bracelet', 'Ring Set', 'Anklet'], [3, 60], [0.02, 0.1]],
        ['beauty', ['Moisturizing', 'Long-lasting', 'Matte', 'Natural', 'Travel'], ['Lipstick Set', 'Face Serum', 'Makeup Brush Kit', 'Eye Shadow Palette', 'Lip Balm'], [4, 70], [0.05, 0.4]],
        ['baby', ['Soft Cotton', 'Cartoon', 'Warm', 'Anti-slip', 'Newborn'], ['Baby Romper', 'Kids Jacket', 'Toddler Shoes', 'Baby Blanket', 'Kids Pajamas'], [12, 90], [0.15, 0.6]],
        ['phone', ['Fast Charging', 'Magnetic', 'Shockproof', 'Wireless', 'Transparent'], ['Phone Case', 'Charger', 'Power Bank', 'Earbuds', 'Phone Holder'], [5, 120], [0.05, 0.4]],
        ['home', ['Stainless Steel', 'Foldable', 'Non-stick', 'Multi-purpose', 'Space-saving'], ['Kitchen Rack', 'Storage Box', 'Frying Pan', 'Knife Set', 'Water Bottle'], [8, 140], [0.3, 2.0]],
        ['sport', ['Quick-dry', 'Adjustable', 'High-elastic', 'Pro', 'Portable'], ['Yoga Pants', 'Resistance Bands', 'Gym Bag', 'Jump Rope', 'Sports Bra'], [9, 95], [0.1, 0.9]],
        ['office', ['Ergonomic', 'Colorful', 'Refillable', 'Compact', 'Premium'], ['Gel Pen Set', 'Notebook', 'Desk Organizer', 'Stapler', 'Sticky Notes'], [2, 45], [0.05, 0.7]],
        ['toy', ['Educational', 'Remote Control', 'Plush', 'Building', 'Musical'], ['Toy Car', 'Building Blocks', 'Teddy Bear', 'Puzzle', 'Doll House'], [10, 150], [0.2, 1.5]],
        ['glasses', ['Anti-blue Light', 'Polarized', 'Retro', 'Round', 'Photochromic'], ['Sunglasses', 'Eyeglass Frame', 'Reading Glasses', 'Kids Glasses', 'Sports Goggles'], [6, 80], [0.03, 0.15]],
        ['electronic', ['Mini', 'Rechargeable', 'Smart', 'LED', 'Bluetooth'], ['Desk Fan', 'Speaker', 'Night Light', 'Hair Trimmer', 'Projector'], [20, 300], [0.2, 1.8]],
    ];

    private const COLORS = ['Black', 'White', 'Beige', 'Pink', 'Blue', 'Green', 'Grey', 'Red'];

    private const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

    private const PER_THEME = 36;

    public function name(): string
    {
        return 'mock';
    }

    /** Deterministic random number in [0,1) — same id always gives the same product. */
    private static function rand(): float
    {
        return mt_rand() / (mt_getrandmax() + 1);
    }

    private static function summary(int $t, int $i): array
    {
        [$key, $words, $nouns, $price, $weight] = self::THEMES[$t];
        $id = (string) (700000000000 + $t * 1000 + $i);
        mt_srand(crc32($id));
        $word = $words[(int) floor(self::rand() * count($words))];
        $noun = $nouns[(int) floor(self::rand() * count($nouns))];
        $year = self::rand() > 0.5 ? '2026 New' : 'Hot Selling';

        return [
            'id' => $id,
            'title' => "{$year} {$word} {$noun} — Factory Wholesale",
            'titleOriginal' => null,
            'mainImage' => "/mock-img/{$id}",
            'priceCny' => round($price[0] + self::rand() * ($price[1] - $price[0]), 2),
            'sold' => (int) floor(self::rand() * 9000),
            'vendorId' => "vendor-{$key}-".($i % 6),
            'vendorName' => 'Guangzhou '.ucfirst($key).' Factory '.(($i % 6) + 1),
            'sourceUrl' => "https://detail.1688.com/offer/{$id}.html",
            'weightKg' => round($weight[0] + self::rand() * ($weight[1] - $weight[0]), 2),
            'minOrderQty' => 1,
        ];
    }

    /** @return array<int, array{0: int, 1: array}> [themeIndex, summary] */
    private static function catalogue(): array
    {
        static $all = null;
        if ($all === null) {
            $all = [];
            foreach (array_keys(self::THEMES) as $t) {
                for ($i = 0; $i < self::PER_THEME; $i++) {
                    $all[] = [$t, self::summary($t, $i)];
                }
            }
        }

        return $all;
    }

    public function search(?string $keyword, ?string $imageUrl, int $page, int $pageSize): array
    {
        $q = strtolower((string) ($keyword ?: $imageUrl ?: 'popular'));
        $words = array_filter(preg_split('/\s+/', $q) ?: []);
        $hits = [];
        foreach (self::catalogue() as [$t, $item]) {
            $key = self::THEMES[$t][0];
            $hay = strtolower("{$key} {$item['title']}");
            foreach ($words as $w) {
                if (str_contains($w, $key) || str_contains($hay, $w) || (strlen($w) > 3 && str_contains($hay, substr($w, 0, -1)))) {
                    $hits[] = $item;
                    break;
                }
            }
        }
        if (! $hits) {
            // Unknown keyword: a stable "random" slice so the page is never empty.
            $all = array_column(self::catalogue(), 1);
            mt_srand(crc32($q));
            shuffle($all);
            $hits = array_slice($all, 0, 48);
        }

        return ['total' => count($hits), 'items' => array_slice($hits, ($page - 1) * $pageSize, $pageSize)];
    }

    public function getProduct(string $id): ?array
    {
        $n = (int) $id - 700000000000;
        $t = intdiv($n, 1000);
        $i = $n % 1000;
        if ($n < 0 || ! isset(self::THEMES[$t]) || $i >= self::PER_THEME) {
            return null;
        }
        $item = self::summary($t, $i);
        $key = self::THEMES[$t][0];
        mt_srand(crc32("detail-{$id}"));

        $colorCount = 2 + (int) floor(self::rand() * 4);
        $colorStart = (int) floor(self::rand() * 3);
        $colors = [];
        foreach (array_slice(self::COLORS, $colorStart, $colorCount) as $ci => $name) {
            $colors[] = ['vid' => "c{$ci}", 'name' => $name, 'image' => "/mock-img/{$id}-{$ci}"];
        }
        $hasSize = ! in_array($key, ['watch', 'jewelry', 'beauty', 'phone', 'home', 'office', 'toy', 'glasses', 'electronic'], true);
        $sizes = [];
        if ($hasSize) {
            foreach (array_slice(self::SIZES, 0, 3 + (int) floor(self::rand() * 3)) as $si => $name) {
                $sizes[] = ['vid' => "s{$si}", 'name' => $name];
            }
        }
        $props = [['pid' => 'color', 'name' => 'Color', 'values' => $colors]];
        if ($sizes) {
            $props[] = ['pid' => 'size', 'name' => 'Size', 'values' => $sizes];
        }
        $skus = [];
        foreach ($colors as $c) {
            foreach ($sizes ?: [null] as $s) {
                $skus[] = [
                    'id' => "{$id}-{$c['vid']}".($s ? "-{$s['vid']}" : ''),
                    'props' => $s ? ['color' => $c['vid'], 'size' => $s['vid']] : ['color' => $c['vid']],
                    'priceCny' => $item['priceCny'],
                    'stock' => (int) floor(self::rand() * 900) + (self::rand() > 0.1 ? 20 : 0),
                ];
            }
        }

        return $item + [
            'images' => array_slice(array_merge([$item['mainImage']], array_column($colors, 'image')), 0, 6),
            'props' => $props,
            'skus' => $skus,
            'priceTiers' => [
                ['minQty' => 1, 'priceCny' => $item['priceCny']],
                ['minQty' => 50, 'priceCny' => round($item['priceCny'] * 0.94, 2)],
                ['minQty' => 200, 'priceCny' => round($item['priceCny'] * 0.88, 2)],
            ],
            'specs' => [
                ['name' => 'Material', 'value' => ['Cotton', 'Polyester', 'PU Leather', 'Alloy', 'ABS Plastic'][(int) floor(self::rand() * 5)]],
                ['name' => 'Origin', 'value' => 'Guangdong, China'],
                ['name' => 'Style', 'value' => self::THEMES[$t][1][0]],
            ],
            'vendorScore' => round(4 + self::rand(), 1),
            'videoUrl' => null,
            'mapVersion' => OtapiProvider::MAP_VERSION,
        ];
    }

    /** Placeholder product photo (SVG) for /mock-img/{seed}. */
    public static function svg(string $seed): string
    {
        $icons = ['🧥', '👗', '👔', '👜', '👟', '⌚', '💍', '💄', '🍼', '📱', '🍳', '🏋️', '📎', '🧸', '🕶️', '🔌'];
        [$id, $variant] = array_pad(explode('-', $seed, 2), 2, null);
        $theme = intdiv(((int) $id) % 100000, 1000) % count($icons);
        $hue = (crc32((string) $id) % 360 + ((int) $variant) * 47) % 360;
        $hue2 = ($hue + 40) % 360;
        $label = $variant !== null ? 'SAMPLE · '.(((int) $variant) + 1) : 'SAMPLE';

        return <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl({$hue} 70% 92%)"/><stop offset="1" stop-color="hsl({$hue2} 65% 80%)"/></linearGradient></defs>
<rect width="400" height="400" fill="url(#g)"/>
<circle cx="200" cy="190" r="110" fill="hsl({$hue} 60% 97%)" opacity=".7"/>
<text x="200" y="230" font-size="130" text-anchor="middle">{$icons[$theme]}</text>
<text x="200" y="365" font-family="Arial,sans-serif" font-size="20" fill="hsl({$hue} 40% 30%)" text-anchor="middle">{$label}</text>
</svg>
SVG;
    }
}
