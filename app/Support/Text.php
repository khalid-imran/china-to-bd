<?php

namespace App\Support;

/** Small text helpers shared by the API mapping, search and admin forms. */
final class Text
{
    /**
     * Clean 1688 machine-translated titles: drop tags like "(Wholesale)", "(Cross-border trading)",
     * "(Physicals)" anywhere in the title, plus leftover commas/spaces. Keeps size info like "(M-8XL)".
     */
    public static function cleanTitle(string $t): string
    {
        $t = preg_replace("/[(（【\\[]\\s*[A-Za-z][A-Za-z\\s\\-&'\\/]{0,30}[)）】\\]]/u", ' ', $t) ?? $t;
        $t = preg_replace('/\s+([,，、])/u', '$1', $t) ?? $t;
        $t = preg_replace('/([,，、])(?:\s*[,，、])+/u', '$1', $t) ?? $t;
        $t = preg_replace('/^[\s,，、]+|[\s,，、]+$/u', '', $t) ?? $t;
        $t = preg_replace('/\s{2,}/u', ' ', $t) ?? $t;

        return trim($t);
    }

    public static function slugify(string $s): string
    {
        $s = strtolower($s);
        $s = str_replace('&', 'and', $s);
        $s = preg_replace('/[^a-z0-9]+/', '-', $s) ?? '';

        return substr(trim($s, '-'), 0, 100);
    }

    /** Bangladeshi mobile number: 01XXXXXXXXX (11 digits). Accepts +880 / 880 prefixes. */
    public static function bdPhone(?string $input): ?string
    {
        $digits = preg_replace('/\D/', '', (string) $input) ?? '';
        $digits = preg_replace('/^880/', '0', $digits) ?? $digits;
        if (str_starts_with($digits, '1')) {
            $digits = '0'.$digits;
        }

        return preg_match('/^01[3-9]\d{8}$/', $digits) ? $digits : null;
    }

    /** ৳1,25,000 style (South-Asian grouping), for server-made messages. */
    public static function bdt(int|float $n): string
    {
        $n = (int) round($n);
        $neg = $n < 0;
        $s = (string) abs($n);
        if (strlen($s) > 3) {
            $last3 = substr($s, -3);
            $rest = substr($s, 0, -3);
            $rest = preg_replace('/\B(?=(\d{2})+(?!\d))/', ',', $rest);
            $s = $rest.','.$last3;
        }

        return ($neg ? '-' : '').'৳'.$s;
    }

    /** Escape LIKE wildcards in user input. */
    public static function likeEscape(string $s): string
    {
        return addcslashes($s, '\\%_');
    }

    /** WhatsApp chat link for a local number like 01712-345678. */
    public static function waLink(string $number): string
    {
        $d = preg_replace('/\D/', '', $number) ?? '';

        return 'https://wa.me/'.preg_replace('/^0/', '880', $d);
    }
}
