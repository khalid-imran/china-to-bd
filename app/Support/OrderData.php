<?php

namespace App\Support;

use App\Models\Order;

/** Orders as camelCase arrays for the Vue pages. */
final class OrderData
{
    public static function summary(Order $o): array
    {
        return [
            'id' => $o->id,
            'orderNo' => $o->order_no,
            'status' => $o->status,
            'shippingMethod' => $o->shipping_method,
            'shipRatePerKg' => $o->ship_rate_per_kg,
            'customerName' => $o->customer_name,
            'phone' => $o->phone,
            'district' => $o->district,
            'productTotal' => $o->product_total,
            'advanceAmount' => $o->advance_amount,
            'paidAmount' => $o->paid_amount,
            'chinaLocalFee' => $o->china_local_fee,
            'shippingCharge' => $o->shipping_charge,
            'weightKg' => $o->weight_kg,
            'createdAt' => $o->created_at?->toIso8601String(),
        ];
    }

    /** Order with items, payments and events (load them first with ->load([...])). */
    public static function full(Order $o, bool $forAdmin = false): array
    {
        $data = self::summary($o) + [
            'address' => $o->address,
            'note' => $o->note,
            'cnyRate' => $o->cny_rate,
            'markupPercent' => $o->markup_percent,
            'items' => $o->items->map(fn ($it) => [
                'id' => $it->id,
                'productId' => (string) $it->product_id,
                'title' => $it->title,
                'image' => $it->image,
                'skuId' => $it->sku_id,
                'skuLabel' => $it->sku_label,
                'quantity' => $it->quantity,
                'unitCny' => $it->unit_cny,
                'unitBdt' => $it->unit_bdt,
                'lineBdt' => $it->line_bdt,
                'weightKg' => $it->weight_kg,
            ] + ($forAdmin ? [
                'sourceUrl' => $it->source_url,
                'vendorId' => $it->vendor_id,
                'vendorName' => $it->vendor_name,
            ] : []))->all(),
            'payments' => $o->payments->map(fn ($p) => [
                'id' => $p->id,
                'method' => $p->method,
                'purpose' => $p->purpose,
                'amount' => $p->amount,
                'senderNumber' => $p->sender_number,
                'trxId' => $p->trx_id,
                'status' => $p->status,
                'createdAt' => $p->created_at?->toIso8601String(),
                'reviewedAt' => $p->reviewed_at?->toIso8601String(),
            ])->all(),
            'events' => $o->events->map(fn ($e) => [
                'id' => $e->id,
                'status' => $e->status,
                'note' => $e->note,
                'byAdmin' => $e->by_admin,
                'createdAt' => $e->created_at?->toIso8601String(),
            ])->all(),
        ];
        if ($forAdmin && $o->relationLoaded('user')) {
            $data['user'] = ['name' => $o->user?->name ?? '', 'phone' => $o->user?->phone ?? ''];
        }

        return $data;
    }
}
