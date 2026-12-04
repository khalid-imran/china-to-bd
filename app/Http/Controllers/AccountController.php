<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderEvent;
use App\Models\Payment;
use App\Support\OrderData;
use App\Support\OrderStatus;
use App\Support\Text;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AccountController extends Controller
{
    public function orders(Request $request): Response
    {
        $list = Order::query()
            ->where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();

        return Inertia::render('Account/Orders', ['orders' => $list->map(fn ($o) => OrderData::summary($o))->all()]);
    }

    private function findOrder(Request $request, string $orderNo): Order
    {
        return Order::query()
            ->where('order_no', $orderNo)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();
    }

    public function show(Request $request, string $orderNo): Response
    {
        $order = $this->findOrder($request, $orderNo)->load(['items', 'payments', 'events']);

        return Inertia::render('Account/Order', [
            'order' => OrderData::full($order),
            'isNew' => $request->boolean('new'),
        ]);
    }

    public function pay(Request $request, string $orderNo): RedirectResponse
    {
        $data = $request->validate([
            'method' => ['required', 'in:BKASH,NAGAD'],
            'sender' => ['required', 'string'],
            'trxId' => ['required', 'string'],
        ]);
        $trxId = strtoupper(trim($data['trxId']));
        if (! preg_match('/^[A-Z0-9]{8,20}$/', $trxId)) {
            throw ValidationException::withMessages(['trxId' => 'Transaction ID looks wrong (8–20 letters/numbers).']);
        }
        $sender = Text::bdPhone($data['sender']);
        if (! $sender) {
            throw ValidationException::withMessages(['sender' => 'Enter the number you sent the money from.']);
        }

        $order = $this->findOrder($request, $orderNo);
        if ($order->status === OrderStatus::CANCELLED) {
            throw ValidationException::withMessages(['trxId' => 'This order is cancelled.']);
        }
        $pendingAdvance = $order->paid_amount < $order->advance_amount;
        $amount = $pendingAdvance ? $order->advance_amount - $order->paid_amount : $order->due();
        if ($amount <= 0) {
            throw ValidationException::withMessages(['trxId' => 'Nothing to pay right now.']);
        }
        if (Payment::query()->where('order_id', $order->id)->where('status', 'PENDING')->exists()) {
            throw ValidationException::withMessages(['trxId' => 'You already submitted a payment. We are checking it.']);
        }

        try {
            DB::transaction(function () use ($order, $data, $pendingAdvance, $amount, $sender, $trxId) {
                Payment::query()->create([
                    'order_id' => $order->id,
                    'method' => $data['method'],
                    'purpose' => $pendingAdvance ? 'ADVANCE' : 'DUE',
                    'amount' => $amount,
                    'sender_number' => $sender,
                    'trx_id' => $trxId,
                ]);
                if ($order->status === OrderStatus::PENDING_PAYMENT) {
                    $order->update(['status' => OrderStatus::PAYMENT_REVIEW]);
                    OrderEvent::query()->create([
                        'order_id' => $order->id,
                        'status' => OrderStatus::PAYMENT_REVIEW,
                        'note' => "{$data['method']} ".Text::bdt($amount)." · TrxID {$trxId}",
                    ]);
                }
            });
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['trxId' => 'This Transaction ID was already used.']);
        }

        return back()->with('success', 'Payment submitted. We will verify it shortly.');
    }

    /** Customer can cancel only before paying. */
    public function cancel(Request $request, string $orderNo): RedirectResponse
    {
        $order = $this->findOrder($request, $orderNo);
        $hasPending = Payment::query()->where('order_id', $order->id)->where('status', 'PENDING')->exists();
        if ($order->status === OrderStatus::PENDING_PAYMENT && ! $hasPending) {
            DB::transaction(function () use ($order) {
                $order->update(['status' => OrderStatus::CANCELLED]);
                OrderEvent::query()->create(['order_id' => $order->id, 'status' => OrderStatus::CANCELLED, 'note' => 'Cancelled by customer']);
            });
        }

        return back()->with('success', 'Order cancelled.');
    }
}
