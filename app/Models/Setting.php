<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

/** Single-row store settings (id = 1). */
class Setting extends Model
{
    public const CREATED_AT = null;

    public $incrementing = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'cny_rate' => 'float',
            'markup_percent' => 'float',
            'air_rate_per_kg' => 'integer',
            'air_rate_special_per_kg' => 'integer',
            'sea_rate_per_kg' => 'integer',
            'sea_rate_special_per_kg' => 'integer',
            'sea_min_kg' => 'integer',
            'advance_percent' => 'integer',
            'min_order_bdt' => 'integer',
        ];
    }

    /**
     * Current settings as a camelCase array (cached; cleared when an admin saves).
     *
     * @return array<string, mixed>
     */
    public static function current(): array
    {
        static $memo = null;

        return $memo ??= Cache::rememberForever('store.settings.v1', function () {
            $row = static::query()->find(1) ?? static::query()->firstOrCreate(['id' => 1]);
            $row->refresh();

            return [
                'siteName' => $row->site_name,
                'tagline' => $row->tagline,
                'cnyRate' => (float) $row->cny_rate,
                'markupPercent' => (float) $row->markup_percent,
                'airRatePerKg' => (int) $row->air_rate_per_kg,
                'airRateSpecialPerKg' => (int) $row->air_rate_special_per_kg,
                'seaRatePerKg' => (int) $row->sea_rate_per_kg,
                'seaRateSpecialPerKg' => (int) $row->sea_rate_special_per_kg,
                'seaMinKg' => (int) $row->sea_min_kg,
                'advancePercent' => (int) $row->advance_percent,
                'minOrderBdt' => (int) $row->min_order_bdt,
                'bkashNumber' => (string) $row->bkash_number,
                'nagadNumber' => (string) $row->nagad_number,
                'phone' => (string) $row->phone,
                'whatsapp' => (string) $row->whatsapp,
                'email' => (string) $row->email,
                'addressBd' => (string) $row->address_bd,
                'addressCn' => (string) $row->address_cn,
                'shippingNotice' => (string) ($row->shipping_notice ?? ''),
            ];
        });
    }

    /** Just the two numbers price maths needs. */
    public static function pricing(): array
    {
        $s = static::current();

        return ['cnyRate' => $s['cnyRate'], 'markupPercent' => $s['markupPercent']];
    }

    public static function forgetCache(): void
    {
        Cache::forget('store.settings.v1');
    }
}
