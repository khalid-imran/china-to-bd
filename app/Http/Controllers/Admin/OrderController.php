<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\Payment;
use App\Support\OrderData;
use App\Support\OrderStatus;
use App\Support\Pricing;
use App\Support\Text;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class OrderController extends Controller
{
    private const PAGE = 50;

    private const TABS = [
        'all' => ['All', null],
        'PAYMENT_REVIEW' => ['Verify payment', ['PAYMENT_REVIEW']],
        'PAID' => ['Send to China', ['PAID']],
        'active' => ['In progress', ['SENT_TO_CHINA', 'PURCHASED', 'CN_WAREHOUSE', 'SHIPPED']],
        'BD_ARRIVED' => ['Arrived', ['BD_ARRIVED', 'OUT_FOR_DELIVERY']],
        'DELIVERED' => ['Delivered', ['DELIVERED']],
        'PENDING_PAYMENT' => ['Unpaid', ['PENDING_PAYMENT']],
        'PROBLEM' => ['Problem', ['PROBLEM']],
        'CANCELLED' => ['Cancelled', ['CANCELLED']],
    ];

    public function index(Request $request): Response
    {
        $tab = array_key_exists((string) $request->query('status'), self::TABS) ? (string) $request->query('status') : 'all';
        $q = trim((string) $request->query('q', ''));
        $before = (int) $request->query('before', 0);

        $query = Order::query()->orderByDesc('id')->limit(self::PAGE + 1);
        if ($statuses = self::TABS[$tab][1]) {
            $query->whereIn('status', $statuses);
        }
        if ($q !== '') {
            $digits = preg_replace('/\D/', '', $q);
            $query->where(function ($w) use ($q, $digits) {
                $w->where('order_no', strtoupper($q));
                if ($digits !== '') {
                    $w->orWhere('phone', 'like', Text::likeEscape($digits).'%');
                }
            });
        }
        if ($before > 0) {
            $query->where('id', '<', $before); // keyset pagination (no OFFSET)
        }
        $rows = $query->get();
        $list = $rows->take(self::PAGE);

        return Inertia::render('Admin/Orders/Index', [
            'orders' => $list->map(fn ($o) => OrderData::summary($o))->values()->all(),
            'tabs' => array_map(fn ($k, $v) => [$k, $v[0]], array_keys(self::TABS), self::TABS),
            'tab' => $tab,
            'q' => $q,
            'before' => $before,
            'nextBefore' => $rows->count() > self::PAGE ? $list->last()->id : null,
        ]);
    }

    public function show(Order $order): Response
    {
        $order->load(['items', 'payments', 'events', 'user']);

        return Inertia::render('Admin/Orders/Show', ['order' => OrderData::full($order, forAdmin: true)]);
    }

    public function sheet(Order $order): Response
    {
        $order->load(['items', 'payments', 'events']);

        return Inertia::render('Admin/Orders/Sheet', ['order' => OrderData::full($order, forAdmin: true)]);
    }

    public function status(Request $request, Order $order): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(OrderStatus::ALL)],
            'note' => ['nullable', 'string', 'max:500'],
        ]);
        DB::transaction(function () use ($order, $data) {
            $order->update(['status' => $data['status']]);
            OrderEvent::query()->create([
                'order_id' => $order->id,
                'status' => $data['status'],
                'note' => trim((string) ($data['note'] ?? '')) ?: null,
                'by_admin' => true,
            ]);
        });

        return back()->with('success', 'Status updated');
    }

    /** Enter the real weight (from the China warehouse) → shipping charge is calculated. */
    public function weight(Request $request, Order $order): RedirectResponse
    {
        $data = $request->validate([
            'weightKg' => ['required', 'numeric', 'min:0', 'max:100000'],
            'ratePerKg' => ['required', 'integer', 'min:0', 'max:100000'],
            'chinaLocalFee' => ['nullable', 'integer', 'min:0', 'max:10000000'],
        ]);
        $weight = round((float) $data['weightKg'], 3);
        $rate = (int) $data['ratePerKg'];
        $fee = (int) ($data['chinaLocalFee'] ?? 0);
        $charge = Pricing::shippingChargeFor($weight, $rate);

        DB::transaction(function () use ($order, $weight, $rate, $fee, $charge) {
            $order->update(['weight_kg' => $weight, 'ship_rate_per_kg' => $rate, 'shipping_charge' => $charge, 'china_local_fee' => $fee]);
            OrderEvent::query()->create([
                'order_id' => $order->id,
                'status' => $order->status,
                'note' => "Weight {$weight} kg × ৳{$rate} = ৳{$charge}; China local ৳{$fee}",
                'by_admin' => true,
            ]);
        });

        return back()->with('success', "Shipping charge set to ৳{$charge}");
    }

    /** Record cash collected on delivery (or any manual payment). */
    public function cash(Request $request, Order $order): RedirectResponse
    {
        $data = $request->validate([
            'amount' => ['required', 'integer', 'min:1', 'max:10000000'],
            'note' => ['nullable', 'string', 'max:100'],
        ]);
        $amount = (int) $data['amount'];
        $note = trim((string) ($data['note'] ?? ''));

        DB::transaction(function () use ($order, $amount, $note) {
            $o = Order::query()->lockForUpdate()->findOrFail($order->id);
            Payment::query()->create([
                'order_id' => $o->id,
                'method' => 'CASH',
                'purpose' => $o->paid_amount >= $o->advance_amount ? 'DUE' : 'ADVANCE',
                'amount' => $amount,
                'trx_id' => "CASH-{$o->id}-".now()->getTimestampMs(),
                'status' => 'VERIFIED',
                'reviewed_at' => now(),
            ]);
            $o->increment('paid_amount', $amount);
            OrderEvent::query()->create([
                'order_id' => $o->id,
                'status' => $o->status,
                'note' => 'Cash '.Text::bdt($amount).' received'.($note !== '' ? " — {$note}" : ''),
                'by_admin' => true,
            ]);
        });

        return back()->with('success', 'Payment recorded');
    }

    /** Approve or reject a bKash/Nagad payment the customer submitted. */
    public function reviewPayment(Request $request, Payment $payment): RedirectResponse
    {
        $approve = $request->boolean('approve');

        DB::transaction(function () use ($payment, $approve) {
            $p = Payment::query()->lockForUpdate()->find($payment->id);
            if (! $p || $p->status !== 'PENDING') {
                return;
            }
            $p->update(['status' => $approve ? 'VERIFIED' : 'REJECTED', 'reviewed_at' => now()]);
            $o = Order::query()->lockForUpdate()->findOrFail($p->order_id);
            $amount = Text::bdt($p->amount);

            if ($approve) {
                $paid = $o->paid_amount + $p->amount;
                $becomesPaid = in_array($o->status, [OrderStatus::PENDING_PAYMENT, OrderStatus::PAYMENT_REVIEW], true) && $paid >= $o->advance_amount;
                $o->paid_amount = $paid;
                if ($becomesPaid) {
                    $o->status = OrderStatus::PAID;
                }
                $o->save();
                OrderEvent::query()->create([
                    'order_id' => $o->id,
                    'status' => $o->status,
                    'note' => "Payment {$amount} verified ({$p->method} {$p->trx_id})",
                    'by_admin' => true,
                ]);
            } else {
                $otherPending = Payment::query()->where('order_id', $o->id)->where('status', 'PENDING')->where('id', '!=', $p->id)->exists();
                if ($o->status === OrderStatus::PAYMENT_REVIEW && ! $otherPending) {
                    $o->update(['status' => OrderStatus::PENDING_PAYMENT]);
                }
                OrderEvent::query()->create([
                    'order_id' => $o->id,
                    'status' => $o->status,
                    'note' => "Payment {$amount} rejected ({$p->method} {$p->trx_id}). Please check and pay again.",
                    'by_admin' => true,
                ]);
            }
        });

        return back()->with('success', $approve ? 'Payment verified' : 'Payment rejected');
    }
}
