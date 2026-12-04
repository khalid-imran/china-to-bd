<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\OrderItem;
use App\Models\Setting;
use App\Services\CheckoutService;
use App\Support\Districts;
use App\Support\OrderStatus;
use App\Support\Pricing;
use App\Support\Text;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class CheckoutController extends Controller
{
    public function __construct(private readonly CheckoutService $checkout) {}

    public function show(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('Checkout', [
            'defaultName' => $user->name,
            'defaultPhone' => $user->phone,
            'districts' => Districts::ALL,
        ]);
    }

    /** Exact server prices for the checkout page (uses saved product data up to 6h old). */
    public function quote(Request $request): JsonResponse
    {
        $cart = CheckoutService::sanitizeCart($request->input('cart'));

        return response()->json($this->checkout->quote($cart, Setting::pricing(), 6 * 3600));
    }

    public function place(Request $request): JsonResponse
    {
        $v = Validator::make($request->all(), [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['required', 'string'],
            'district' => ['required', 'string', 'min:2', 'max:60'],
            'address' => ['required', 'string', 'min:8', 'max:500'],
            'note' => ['nullable', 'string', 'max:500'],
            'shipping' => ['required', 'in:AIR,SEA'],
        ], [
            'name.*' => "Enter the receiver's name",
            'district.*' => 'Select a district',
            'address.*' => 'Enter the full delivery address',
        ]);
        if ($v->fails()) {
            return response()->json(['ok' => false, 'error' => $v->errors()->first()]);
        }
        $data = $v->validated();
        $phone = Text::bdPhone($data['phone']);
        if (! $phone) {
            return response()->json(['ok' => false, 'error' => 'Enter a valid Bangladeshi mobile number.']);
        }
        $items = CheckoutService::sanitizeCart($request->input('cart'));
        if (! $items) {
            return response()->json(['ok' => false, 'error' => 'Your cart is empty.']);
        }

        // Network calls (price check against the API) happen BEFORE the DB transaction.
        $settings = Setting::current();
        $quote = $this->checkout->quote($items, Setting::pricing(), 3600);
        if ($quote['problems']) {
            return response()->json(['ok' => false, 'error' => 'Some items changed. Please review your cart.', 'quote' => $quote]);
        }
        if ($quote['productTotal'] < $settings['minOrderBdt']) {
            return response()->json(['ok' => false, 'error' => "Minimum order is ৳{$settings['minOrderBdt']}."]);
        }

        $sea = $data['shipping'] === 'SEA';
        $advance = Pricing::advanceFor($quote['productTotal'], $settings['advancePercent']);
        $status = $advance > 0 ? OrderStatus::PENDING_PAYMENT : OrderStatus::PAID;

        $orderNo = DB::transaction(function () use ($request, $data, $phone, $quote, $settings, $sea, $advance, $status) {
            $order = Order::query()->create([
                'order_no' => 'TMP-'.Str::random(18),
                'user_id' => $request->user()->id,
                'status' => $status,
                'shipping_method' => $data['shipping'],
                'ship_rate_per_kg' => $sea ? $settings['seaRatePerKg'] : $settings['airRatePerKg'],
                'cny_rate' => $settings['cnyRate'],
                'markup_percent' => $settings['markupPercent'],
                'customer_name' => trim($data['name']),
                'phone' => $phone,
                'district' => trim($data['district']),
                'address' => trim($data['address']),
                'note' => trim((string) ($data['note'] ?? '')) ?: null,
                'product_total' => $quote['productTotal'],
                'advance_amount' => $advance,
            ]);
            // CB + yymmdd + id, e.g. CB2612030042
            $no = 'CB'.now()->format('ymd').str_pad((string) $order->id, 4, '0', STR_PAD_LEFT);
            $order->update(['order_no' => $no]);

            OrderItem::query()->insert(array_map(fn ($l) => [
                'order_id' => $order->id,
                'product_id' => (int) $l['productId'],
                'title' => mb_substr($l['title'], 0, 500),
                'image' => mb_substr($l['image'], 0, 600),
                'sku_id' => $l['skuId'],
                'sku_label' => mb_substr($l['skuLabel'], 0, 255),
                'quantity' => $l['qty'],
                'unit_cny' => $l['unitCny'],
                'unit_bdt' => $l['unitBdt'],
                'line_bdt' => $l['lineBdt'],
                'source_url' => mb_substr($l['sourceUrl'], 0, 600),
                'vendor_id' => $l['vendorId'] ? mb_substr($l['vendorId'], 0, 128) : null,
                'vendor_name' => $l['vendorName'] ? mb_substr($l['vendorName'], 0, 255) : null,
                'weight_kg' => $l['weightKg'],
            ], $quote['lines']));
            OrderEvent::query()->create(['order_id' => $order->id, 'status' => $status, 'note' => 'Order placed']);

            return $no;
        });

        return response()->json(['ok' => true, 'orderNo' => $orderNo]);
    }
}
