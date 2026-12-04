<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\Products\ProductService;
use App\Support\OrderData;
use App\Support\Text;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(ProductService $products): Response
    {
        // Start of today in Bangladesh, as UTC (the database works in UTC).
        $startOfDay = now('Asia/Dhaka')->startOfDay()->utc()->format('Y-m-d H:i:s');

        $byStatus = DB::table('orders')->select('status', DB::raw('count(*) as n'))->groupBy('status')->pluck('n', 'status');
        $today = DB::table('orders')->where('created_at', '>=', $startOfDay)
            ->selectRaw('count(*) as n, coalesce(sum(product_total), 0) as total')->first();
        $pendingPayments = DB::table('payments')->where('status', 'PENDING')->count();
        $saved = DB::table('products')->count();
        $priceChanges = DB::table('products')->where('price_change_pending', true)->count();
        $c = fn (string ...$statuses) => array_sum(array_map(fn ($s) => (int) ($byStatus[$s] ?? 0), $statuses));

        $cards = [
            ['label' => 'Payments to verify', 'value' => $pendingPayments, 'href' => '/admin/orders?status=PAYMENT_REVIEW', 'hot' => $pendingPayments > 0],
            ['label' => 'Paid — send to China', 'value' => $c('PAID'), 'href' => '/admin/orders?status=PAID', 'hot' => $c('PAID') > 0],
            ['label' => 'In China / shipping', 'value' => $c('SENT_TO_CHINA', 'PURCHASED', 'CN_WAREHOUSE', 'SHIPPED'), 'href' => '/admin/orders?status=active'],
            ['label' => 'Arrived in BD', 'value' => $c('BD_ARRIVED', 'OUT_FOR_DELIVERY'), 'href' => '/admin/orders?status=BD_ARRIVED'],
            ['label' => 'Problems', 'value' => $c('PROBLEM'), 'href' => '/admin/orders?status=PROBLEM', 'hot' => $c('PROBLEM') > 0],
            ['label' => 'Price changes to review', 'value' => $priceChanges, 'href' => '/admin/price-changes', 'hot' => $priceChanges > 0],
            ['label' => 'Orders today', 'value' => (int) $today->n, 'sub' => Text::bdt((int) $today->total)],
        ];

        return Inertia::render('Admin/Dashboard', [
            'cards' => $cards,
            'recent' => Order::query()->orderByDesc('id')->limit(10)->get()->map(fn ($o) => OrderData::summary($o))->all(),
            'offline' => $products->offlineReason(),
            'savedProducts' => $saved,
        ]);
    }
}
