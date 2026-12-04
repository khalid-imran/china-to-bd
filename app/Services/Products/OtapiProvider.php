<?php

namespace App\Services\Products;

use App\Support\Text;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Otapi 1688 on RapidAPI — https://rapidapi.com/open-trade-commerce-open-trade-commerce-default/api/otapi-1688
 * Endpoints used:
 *   GET /BatchSearchItemsFrame?language=en&framePosition=0&frameSize=50&ItemTitle=...&ImageUrl=...
 *   GET /BatchGetItemFullInfo?language=en&itemId=abb-<offerId>
 * Response format (OTAPI docs): { ErrorCode: "Ok", Result: {...} }
 * Run `php artisan api:test handbag` to check the mapping against real responses.
 */
class OtapiProvider implements ProductProvider
{
    public const MAP_VERSION = 2;

    private const OFFER_PREFIX = 'abb-';

    public function __construct(
        private readonly string $key,
        private readonly string $host,
        private readonly string $language = 'en',
        private readonly int $timeout = 15,
    ) {}

    public function name(): string
    {
        return 'otapi';
    }

    public function search(?string $keyword, ?string $imageUrl, int $page, int $pageSize): array
    {
        $data = $this->call('BatchSearchItemsFrame', [
            'framePosition' => ($page - 1) * $pageSize,
            'frameSize' => $pageSize,
            'ItemTitle' => $keyword,
            'ImageUrl' => $imageUrl,
        ]);
        $block = $data['Result']['Items']['Items'] ?? $data['Result']['Items'] ?? [];
        $content = is_array($block['Content'] ?? null) ? $block['Content'] : [];
        $items = [];
        foreach ($content as $i) {
            if (! empty($i['HasError']) || (($i['IsSellAllowed'] ?? true) === false)) {
                continue;
            }
            $items[] = self::mapSummary($i);
        }

        return ['total' => (int) self::num($block['TotalCount'] ?? null, count($content)), 'items' => $items];
    }

    public function getProduct(string $id): ?array
    {
        $data = $this->call('BatchGetItemFullInfo', ['itemId' => self::OFFER_PREFIX.$id]);
        $item = $data['Result']['Item'] ?? null;
        if (! $item || ! empty($item['HasError'])) {
            return null;
        }

        return self::mapDetail($item);
    }

    /** @return array<string, mixed>|null */
    private function call(string $path, array $params): ?array
    {
        if ($this->key === '') {
            throw new RuntimeException('RAPIDAPI_KEY is missing. Add it to .env or set PRODUCT_PROVIDER=mock.');
        }
        $query = ['language' => $this->language];
        foreach ($params as $k => $v) {
            if ($v !== null && $v !== '') {
                $query[$k] = (string) $v;
            }
        }

        try {
            $res = Http::withHeaders([
                'x-rapidapi-key' => $this->key,
                'x-rapidapi-host' => $this->host,
            ])->acceptJson()->timeout($this->timeout)->connectTimeout(8)
                ->get("https://{$this->host}/{$path}", $query);
        } catch (ConnectionException $e) {
            throw new RuntimeException("Could not reach https://{$this->host} ({$e->getMessage()}). Check RAPIDAPI_HOST in .env, your internet/VPN, or antivirus HTTPS scanning.", 0, $e);
        }

        if (! $res->successful()) {
            throw new RuntimeException("Otapi {$path} HTTP {$res->status()}: ".mb_substr($res->body(), 0, 200));
        }
        $data = $res->json();
        $code = $data['ErrorCode'] ?? null;
        if ($code && $code !== 'Ok') {
            if ($code === 'NotFound' || $code === 'ItemNotFound') {
                return null;
            }
            throw new RuntimeException("Otapi {$path} error {$code}: ".($data['ErrorDescription'] ?? ''));
        }

        return is_array($data) ? $data : null;
    }

    // ── mapping ────────────────────────────────────────────────

    private static function num(mixed $v, float $fallback = 0): float
    {
        if (is_int($v) || is_float($v)) {
            return is_finite((float) $v) ? (float) $v : $fallback;
        }
        if (is_string($v) && is_numeric(trim($v))) {
            return (float) $v;
        }
        if (is_string($v) && preg_match('/^\s*-?\d+(\.\d+)?/', $v, $m)) {
            return (float) $m[0];
        }

        return $fallback;
    }

    private static function priceOf(mixed $p): float
    {
        if (is_array($p)) {
            return self::num($p['OriginalPrice'] ?? $p['Price'] ?? null);
        }

        return self::num($p);
    }

    private static function https(?string $u): string
    {
        if (! $u) {
            return '';
        }
        $u = preg_replace('~^//~', 'https://', $u);

        return preg_replace('~^http://~', 'https://', $u);
    }

    private static function featured(array $item, string $name): ?string
    {
        foreach ($item['FeaturedValues'] ?? [] as $f) {
            if (($f['Name'] ?? null) === $name) {
                return isset($f['Value']) ? (string) $f['Value'] : null;
            }
        }

        return null;
    }

    private static function sourceUrlFor(string $id): string
    {
        return "https://detail.1688.com/offer/{$id}.html";
    }

    /** @return array<int, array{minQty: int, priceCny: float}> */
    private static function mapTiers(array $item): array
    {
        $ranges = $item['QuantityRanges'] ?? ($item['Price']['QuantityRanges'] ?? []);
        $tiers = [];
        foreach (is_array($ranges) ? $ranges : [] as $r) {
            $price = self::priceOf($r['Price'] ?? null);
            if ($price > 0) {
                $tiers[] = ['minQty' => (int) max(1, self::num($r['MinQuantity'] ?? null, 1)), 'priceCny' => round($price, 2)];
            }
        }
        usort($tiers, fn ($a, $b) => $a['minQty'] <=> $b['minQty']);

        return $tiers;
    }

    public static function mapSummary(array $item): array
    {
        $id = preg_replace('/^abb-/', '', (string) ($item['Id'] ?? ''));
        $tiers = self::mapTiers($item);
        // Show the price for the smallest quantity (what a retail customer pays), not the bulk price.
        $price = ($tiers[0]['priceCny'] ?? 0) ?: self::priceOf($item['Price'] ?? null);
        $sold = self::num($item['Volume'] ?? null) ?: self::num(self::featured($item, 'TotalSales')) ?: self::num(self::featured($item, 'SalesInLast30Days'));
        $title = Text::cleanTitle((string) ($item['Title'] ?? '')) ?: ($item['OriginalTitle'] ?? '') ?: "1688 item {$id}";
        $weight = self::num($item['ActualWeightInfo']['Weight'] ?? null) ?: self::num($item['PhysicalParameters']['ProviderApproxWeight'] ?? null);

        return [
            'id' => $id,
            'title' => $title,
            'titleOriginal' => ($item['OriginalTitle'] ?? null) ?: null,
            'mainImage' => self::https($item['MainPictureUrl'] ?? ($item['Pictures'][0]['Url'] ?? '')),
            'priceCny' => round((float) $price, 2),
            'sold' => (int) $sold,
            'vendorId' => ($item['VendorId'] ?? null) ?: null,
            'vendorName' => ($item['VendorDisplayName'] ?? null) ?: (($item['VendorName'] ?? null) ?: null),
            'sourceUrl' => ($item['ExternalItemUrl'] ?? null) ?: (($item['TaobaoItemUrl'] ?? null) ?: self::sourceUrlFor($id)),
            'weightKg' => $weight ?: null,
            'minOrderQty' => (int) max(1, self::num($item['FirstLotQuantity'] ?? null, 1)),
        ];
    }

    public static function mapDetail(array $item): array
    {
        $summary = self::mapSummary($item);

        // Configurable attributes (Color, Size, ...) grouped by property id. SKUs may refer to them
        // by id ("1627207"/"28326") OR by the original Chinese name/value ("颜色"/"菱格白色"),
        // so remember every alias.
        $props = [];      // pid → prop
        $pidAlias = [];   // any name → pid
        $vidAlias = [];   // pid → (any value name → vid)
        $specs = [];
        foreach ($item['Attributes'] ?? [] as $a) {
            if (! empty($a['IsConfigurator'])) {
                $pid = (string) ($a['Pid'] ?? '');
                if (! isset($props[$pid])) {
                    $props[$pid] = ['pid' => $pid, 'name' => ($a['PropertyName'] ?? '') ?: (($a['OriginalPropertyName'] ?? '') ?: 'Option'), 'values' => []];
                    $vidAlias[$pid] = [];
                }
                foreach ([$a['Pid'] ?? null, $a['PropertyName'] ?? null, $a['OriginalPropertyName'] ?? null] as $k) {
                    if ($k !== null && $k !== '') {
                        $pidAlias[(string) $k] = $pid;
                    }
                }
                $vid = (string) ($a['Vid'] ?? '');
                foreach ([$a['Vid'] ?? null, $a['Value'] ?? null, $a['ValueAlias'] ?? null, $a['OriginalValue'] ?? null, $a['OriginalValueAlias'] ?? null] as $k) {
                    if ($k !== null && $k !== '') {
                        $vidAlias[$pid][(string) $k] = $vid;
                    }
                }
                if (! self::hasVid($props[$pid]['values'], $vid)) {
                    $value = ['vid' => $vid, 'name' => ($a['ValueAlias'] ?? '') ?: (($a['Value'] ?? '') ?: (($a['OriginalValue'] ?? '') ?: $vid))];
                    $img = self::https(($a['ImageUrl'] ?? '') ?: ($a['MiniImageUrl'] ?? ''));
                    if ($img) {
                        $value['image'] = $img;
                    }
                    $props[$pid]['values'][] = $value;
                }
            } elseif (! empty($a['PropertyName']) && (($a['Value'] ?? '') !== '' || ($a['OriginalValue'] ?? '') !== '')) {
                $specs[] = ['name' => (string) $a['PropertyName'], 'value' => (string) (($a['Value'] ?? '') ?: $a['OriginalValue'])];
            }
        }

        $skus = [];
        foreach ($item['ConfiguredItems'] ?? [] as $c) {
            $skuProps = [];
            foreach ($c['Configurators'] ?? [] as $x) {
                $rawPid = (string) ($x['Pid'] ?? '');
                $pid = $pidAlias[$rawPid] ?? $rawPid;
                $rawVid = (string) ($x['Vid'] ?? '');
                $vid = $vidAlias[$pid][$rawVid] ?? $rawVid;
                $skuProps[$pid] = $vid;
                // SKU uses a property/value we didn't see in Attributes → add it so it can be selected.
                if (! isset($props[$pid])) {
                    $props[$pid] = ['pid' => $pid, 'name' => $rawPid, 'values' => []];
                    $vidAlias[$pid] = [];
                }
                if (! self::hasVid($props[$pid]['values'], $vid)) {
                    $props[$pid]['values'][] = ['vid' => $vid, 'name' => $rawVid];
                }
            }
            $skus[] = [
                'id' => (string) ($c['Id'] ?? ''),
                'props' => $skuProps,
                'priceCny' => round(self::priceOf($c['Price'] ?? null) ?: $summary['priceCny'], 2),
                'stock' => (int) self::num($c['Quantity'] ?? null, 0),
            ];
        }
        // Some offers report 0 for every SKU (stock not provided) → treat as unknown, don't block ordering.
        if ($skus && count(array_filter($skus, fn ($s) => $s['stock'] > 0)) === 0) {
            foreach ($skus as &$s) {
                $s['stock'] = -1;
            }
            unset($s);
        }

        $images = [];
        foreach ($item['Pictures'] ?? [] as $p) {
            $large = $p['Large']['Url'] ?? null;
            $u = self::https($large && ! str_contains($large, '_100x100') ? $large : ($p['Url'] ?? ''));
            if ($u) {
                $images[] = $u;
            }
        }

        $vendorScore = self::num($item['VendorScore'] ?? null);
        $video = self::https($item['Videos'][0]['Url'] ?? null);

        return $summary + [
            'images' => $images ?: [$summary['mainImage']],
            'props' => array_values($props),
            'skus' => $skus,
            'priceTiers' => self::mapTiers($item),
            'specs' => array_slice($specs, 0, 20),
            'vendorScore' => $vendorScore ?: null,
            'videoUrl' => $video ?: null,
            'mapVersion' => self::MAP_VERSION,
        ];
    }

    private static function hasVid(array $values, string $vid): bool
    {
        foreach ($values as $v) {
            if ($v['vid'] === $vid) {
                return true;
            }
        }

        return false;
    }
}
