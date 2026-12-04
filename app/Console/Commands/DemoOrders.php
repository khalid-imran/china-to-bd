<?php

namespace App\Console\Commands;

use App\Models\Order;
use App\Models\Setting;
use App\Models\User;
use App\Support\Pricing;
use App\Support\Text;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Fill the admin panel with realistic sample orders for a demo — uses products already saved in
 * the database, makes NO API calls. Every demo order has a note starting with "DEMO".
 */
class DemoOrders extends Command
{
    protected $signature = 'demo:orders {action=add : add | clear}';

    protected $description = 'Add (or clear) sample orders for a demo';

    private const CUSTOMERS = [
        ['Rahim Uddin', '01811000001', 'Dhaka', 'House 12, Road 5, Dhanmondi'],
        ['Nusrat Jahan', '01811000002', 'Chattogram', 'Flat 3B, GEC Circle'],
        ['Sabbir Hossain', '01811000003', 'Jashore', 'Rail Road, Jashore Sadar'],
        ['Farhana Akter', '01811000004', 'Sylhet', 'Zindabazar, Sylhet'],
        ['Tanvir Ahmed', '01811000005', 'Khulna', 'KDA Avenue, Khulna'],
    ];

    // status, shipping, weight (kg) or null, payment situation
    private const PLAN = [
        ['PAYMENT_REVIEW', 'AIR', null, 'pending'],
        ['PAYMENT_REVIEW', 'AIR', null, 'pending'],
        ['PAID', 'AIR', null, 'paid'],
        ['SENT_TO_CHINA', 'SEA', null, 'paid'],
        ['CN_WAREHOUSE', 'AIR', 2.4, 'paid'],
        ['BD_ARRIVED', 'AIR', 1.6, 'paid'],
        ['DELIVERED', 'AIR', 0.9, 'full'],
        ['PENDING_PAYMENT', 'AIR', null, 'none'],
    ];

    private const FLOW = ['PENDING_PAYMENT', 'PAID', 'SENT_TO_CHINA', 'PURCHASED', 'CN_WAREHOUSE', 'SHIPPED', 'BD_ARRIVED', 'OUT_FOR_DELIVERY', 'DELIVERED'];

    public function handle(): int
    {
        if ($this->argument('action') === 'clear') {
            $n = Order::query()->where('note', 'like', 'DEMO%')->delete(); // items/payments/events cascade

            $this->info("✔ Removed {$n} demo orders");

            return self::SUCCESS;
        }

        $s = Setting::current();
        $pool = DB::table('products')->orderByDesc('updated_at')->limit(60)
            ->get(['id', 'title', 'main_image', 'price_cny', 'source_url', 'vendor_id', 'vendor_name', 'weight_kg']);
        if ($pool->count() < 3) {
            $this->error('No products saved yet — open the site once (or run php artisan products:sync) first.');

            return self::FAILURE;
        }

        $pwd = Hash::make('demo12345');
        $userIds = [];
        foreach (self::CUSTOMERS as [$name, $phone]) {
            $userIds[] = User::query()->firstOrCreate(['phone' => $phone], ['name' => $name, 'password_hash' => $pwd, 'role' => 'CUSTOMER'])->id;
        }

        $trx = (int) (microtime(true) * 1000) % 100000;
        foreach (self::PLAN as $i => [$status, $ship, $weight, $pay]) {
            $ci = $i % count(self::CUSTOMERS);
            [$name, $phone, $district, $address] = self::CUSTOMERS[$ci];
            $picks = array_slice([$pool[($i * 7) % $pool->count()], $pool[($i * 7 + 3) % $pool->count()]], 0, 1 + ($i % 2));
            $lines = [];
            foreach ($picks as $k => $p) {
                $qty = [2, 5, 1, 3, 10][($i + $k) % 5];
                $unit = Pricing::toBdt((float) $p->price_cny, $s['cnyRate'], $s['markupPercent']);
                $lines[] = [$p, $qty, $unit, $unit * $qty];
            }
            $productTotal = array_sum(array_column($lines, 3));
            $advance = Pricing::advanceFor($productTotal, $s['advancePercent']);
            $rate = $ship === 'AIR' ? $s['airRatePerKg'] : $s['seaRatePerKg'];
            $shipping = $weight ? Pricing::shippingChargeFor($weight, $rate) : 0;
            $chinaFee = $weight ? 60 : 0;
            $paid = $pay === 'paid' ? $advance : ($pay === 'full' ? $productTotal + $shipping + $chinaFee : 0);
            $created = now()->subHours((count(self::PLAN) - $i) * 26);

            $id = DB::transaction(function () use ($userIds, $ci, $status, $ship, $rate, $s, $name, $phone, $district, $address, $productTotal, $advance, $paid, $chinaFee, $weight, $shipping, $created, $lines, $pay, &$trx) {
                $id = DB::table('orders')->insertGetId([
                    'order_no' => 'TMP-'.Str::random(18),
                    'user_id' => $userIds[$ci],
                    'status' => $status,
                    'shipping_method' => $ship,
                    'ship_rate_per_kg' => $rate,
                    'cny_rate' => $s['cnyRate'],
                    'markup_percent' => $s['markupPercent'],
                    'customer_name' => $name,
                    'phone' => $phone,
                    'district' => $district,
                    'address' => $address,
                    'note' => 'DEMO order',
                    'product_total' => $productTotal,
                    'advance_amount' => $advance,
                    'paid_amount' => $paid,
                    'china_local_fee' => $chinaFee,
                    'weight_kg' => $weight,
                    'shipping_charge' => $shipping,
                    'created_at' => $created,
                    'updated_at' => $created,
                ]);
                DB::table('orders')->where('id', $id)->update(['order_no' => 'CB'.$created->format('ymd').str_pad((string) $id, 4, '0', STR_PAD_LEFT)]);
                DB::table('order_items')->insert(array_map(fn ($l) => [
                    'order_id' => $id,
                    'product_id' => $l[0]->id,
                    'title' => mb_substr(Text::cleanTitle($l[0]->title) ?: $l[0]->title, 0, 500),
                    'image' => $l[0]->main_image,
                    'sku_label' => '',
                    'quantity' => $l[1],
                    'unit_cny' => $l[0]->price_cny,
                    'unit_bdt' => $l[2],
                    'line_bdt' => $l[3],
                    'source_url' => $l[0]->source_url,
                    'vendor_id' => $l[0]->vendor_id,
                    'vendor_name' => $l[0]->vendor_name,
                    'weight_kg' => $l[0]->weight_kg,
                ], $lines));
                if ($pay !== 'none') {
                    DB::table('payments')->insert([
                        'order_id' => $id,
                        'method' => 'BKASH',
                        'purpose' => 'ADVANCE',
                        'amount' => $advance,
                        'sender_number' => $phone,
                        'trx_id' => 'DEMO'.str_pad((string) $trx++, 8, '0', STR_PAD_LEFT),
                        'status' => $pay === 'pending' ? 'PENDING' : 'VERIFIED',
                        'created_at' => $created,
                        'reviewed_at' => $pay === 'pending' ? null : $created,
                    ]);
                }
                // Timeline events up to the current status
                $upto = $status === 'PAYMENT_REVIEW' ? 0 : array_search($status, self::FLOW, true);
                $events = [];
                foreach (array_slice(self::FLOW, 0, $upto + 1) as $k => $st) {
                    $events[] = [
                        'order_id' => $id,
                        'status' => $st,
                        'note' => $k === 0 ? 'Order placed' : ($st === 'CN_WAREHOUSE' && $weight ? "Weighed {$weight} kg" : null),
                        'by_admin' => $k > 0,
                        'created_at' => $created->copy()->addHours($k * 3),
                    ];
                }
                if ($status === 'PAYMENT_REVIEW') {
                    $events[] = ['order_id' => $id, 'status' => $status, 'note' => "BKASH ৳{$advance}", 'by_admin' => false, 'created_at' => $created->copy()->addMinutes(10)];
                }
                DB::table('order_events')->insert($events);

                return $id;
            });
            $this->line("✔ Order {$id} · {$status} · {$name}");
        }
        $this->info("\nDone. Demo customers can sign in with their phone (e.g. 01811000001) and password demo12345.");
        $this->line('Remove later with: php artisan demo:orders clear');

        return self::SUCCESS;
    }
}
