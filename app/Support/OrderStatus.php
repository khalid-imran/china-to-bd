<?php

namespace App\Support;

/** Order / payment value lists. Labels and colours for the UI live in resources/js/lib/orderStatus.js. */
final class OrderStatus
{
    public const PENDING_PAYMENT = 'PENDING_PAYMENT'; // order placed, waiting for advance payment
    public const PAYMENT_REVIEW = 'PAYMENT_REVIEW';   // customer submitted bKash/Nagad TrxID
    public const PAID = 'PAID';                       // advance verified → ready to send to China team
    public const SENT_TO_CHINA = 'SENT_TO_CHINA';     // order sheet sent to China team
    public const PURCHASED = 'PURCHASED';             // China team bought from supplier
    public const CN_WAREHOUSE = 'CN_WAREHOUSE';       // received at China warehouse, weighed
    public const SHIPPED = 'SHIPPED';                 // on the way to Bangladesh
    public const BD_ARRIVED = 'BD_ARRIVED';           // arrived in Bangladesh, shipping charge due
    public const OUT_FOR_DELIVERY = 'OUT_FOR_DELIVERY';
    public const DELIVERED = 'DELIVERED';
    public const PROBLEM = 'PROBLEM';                 // out of stock / price changed / needs customer action
    public const CANCELLED = 'CANCELLED';

    public const ALL = [
        self::PENDING_PAYMENT, self::PAYMENT_REVIEW, self::PAID, self::SENT_TO_CHINA, self::PURCHASED,
        self::CN_WAREHOUSE, self::SHIPPED, self::BD_ARRIVED, self::OUT_FOR_DELIVERY, self::DELIVERED,
        self::PROBLEM, self::CANCELLED,
    ];

    public const SHIPPING_METHODS = ['AIR', 'SEA'];

    public const PAYMENT_METHODS = ['BKASH', 'NAGAD', 'CASH', 'ONLINE'];
}
