<?php

namespace App\Console\Commands;

use App\Services\Products\ProductProvider;
use Illuminate\Console\Command;

/** Check your API key and see how the provider's data maps into our product format. Does NOT touch the database. */
class ApiTest extends Command
{
    protected $signature = 'api:test {query=handbag : Search words, or one 1688 product id}';

    protected $description = 'Call the 1688 API once or twice and print the mapped result (1–2 API calls)';

    public function handle(ProductProvider $provider): int
    {
        $arg = trim((string) $this->argument('query')) ?: 'handbag';
        $this->line("Provider: {$provider->name()}\n");

        $id = preg_match('/^\d{6,16}$/', $arg) ? $arg : '';
        if (! $id) {
            $t = microtime(true);
            $res = $provider->search($arg, null, 1, 10);
            $this->line("Search \"{$arg}\" → ".count($res['items'])." items of {$res['total']} (".round((microtime(true) - $t) * 1000).' ms)');
            foreach (array_slice($res['items'], 0, 5) as $p) {
                $this->line("  {$p['id']}  ¥{$p['priceCny']}  sold {$p['sold']}  ".mb_substr($p['title'], 0, 70));
            }
            $id = $res['items'][0]['id'] ?? '';
        }
        if (! $id) {
            $this->warn('No product to inspect.');

            return self::SUCCESS;
        }

        $t = microtime(true);
        $d = $provider->getProduct($id);
        $this->line("\nDetail {$id} (".round((microtime(true) - $t) * 1000).' ms):');
        if (! $d) {
            $this->warn('  not found');

            return self::SUCCESS;
        }
        $this->line(json_encode([
            'title' => $d['title'],
            'priceCny' => $d['priceCny'],
            'priceTiers' => $d['priceTiers'],
            'minOrderQty' => $d['minOrderQty'],
            'weightKg' => $d['weightKg'],
            'images' => count($d['images']),
            'props' => array_map(fn ($p) => "{$p['name']} (".count($p['values']).')', $d['props']),
            'skus' => count($d['skus']),
            'firstSku' => $d['skus'][0] ?? null,
            'vendor' => $d['vendorName'],
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        return self::SUCCESS;
    }
}
