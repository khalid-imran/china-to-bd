<?php

namespace App\Support;

/**
 * Turn whatever the customer pastes into a 1688 offer id.
 * Works with: https://detail.1688.com/offer/928951972217.html, m.1688.com links,
 * links with ?offerId=..., our own /product/<id> links, or a bare id.
 */
final class LinkParser
{
    private const PATTERNS = [
        '~1688\.com/offer/(\d{6,16})\.html~i',
        '~[?&](?:offerId|offer_id|id)=(\d{6,16})~i',
        '~1688\.com/.*?/(\d{9,16})(?:\.html)?~i',
        '~/product/(\d{6,16})~i',
    ];

    public static function offerId(string $input): ?string
    {
        $text = trim($input);
        if (preg_match('/^\d{9,16}$/', $text)) {
            return $text;
        }
        if (! preg_match('~1688|/product/~i', $text)) {
            return null;
        }
        foreach (self::PATTERNS as $re) {
            if (preg_match($re, $text, $m)) {
                return $m[1];
            }
        }

        return null;
    }
}
