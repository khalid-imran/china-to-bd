<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    /** camelCase form field → database column */
    private const FIELDS = [
        'siteName' => 'site_name', 'tagline' => 'tagline', 'cnyRate' => 'cny_rate', 'markupPercent' => 'markup_percent',
        'airRatePerKg' => 'air_rate_per_kg', 'airRateSpecialPerKg' => 'air_rate_special_per_kg',
        'seaRatePerKg' => 'sea_rate_per_kg', 'seaRateSpecialPerKg' => 'sea_rate_special_per_kg', 'seaMinKg' => 'sea_min_kg',
        'advancePercent' => 'advance_percent', 'minOrderBdt' => 'min_order_bdt',
        'bkashNumber' => 'bkash_number', 'nagadNumber' => 'nagad_number', 'phone' => 'phone', 'whatsapp' => 'whatsapp',
        'email' => 'email', 'addressBd' => 'address_bd', 'addressCn' => 'address_cn', 'shippingNotice' => 'shipping_notice',
    ];

    public function edit(): Response
    {
        return Inertia::render('Admin/Settings', ['values' => Setting::current()]);
    }

    public function update(Request $request): RedirectResponse
    {
        $money = ['required', 'integer', 'min:0', 'max:1000000'];
        $text = fn (int $max) => ['nullable', 'string', "max:{$max}"];
        $data = $request->validate([
            'siteName' => ['required', 'string', 'min:2', 'max:100'],
            'tagline' => $text(200),
            'cnyRate' => ['required', 'numeric', 'gt:0', 'max:1000'],
            'markupPercent' => ['required', 'numeric', 'min:0', 'max:500'],
            'airRatePerKg' => $money,
            'airRateSpecialPerKg' => $money,
            'seaRatePerKg' => $money,
            'seaRateSpecialPerKg' => $money,
            'seaMinKg' => $money,
            'advancePercent' => ['required', 'integer', 'min:0', 'max:100'],
            'minOrderBdt' => $money,
            'bkashNumber' => $text(20),
            'nagadNumber' => $text(20),
            'phone' => $text(30),
            'whatsapp' => $text(30),
            'email' => $text(120),
            'addressBd' => $text(300),
            'addressCn' => $text(300),
            'shippingNotice' => $text(2000),
        ]);

        $row = [];
        foreach (self::FIELDS as $field => $column) {
            $v = $data[$field] ?? null;
            $row[$column] = is_string($v) ? trim($v) : ($v ?? ($column === 'shipping_notice' ? null : ''));
        }
        Setting::query()->updateOrCreate(['id' => 1], $row);
        Setting::forgetCache();

        return back()->with('success', 'Settings saved. The site uses the new values immediately.');
    }
}
