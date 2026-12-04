// Turn whatever the customer pastes into a 1688 offer id (same rules as app/Support/LinkParser.php).
const PATTERNS = [
    /1688\.com\/offer\/(\d{6,16})\.html/i,
    /[?&](?:offerId|offer_id|id)=(\d{6,16})/i,
    /1688\.com\/.*?\/(\d{9,16})(?:\.html)?/i,
    /\/product\/(\d{6,16})/i,
];

export function parseOfferId(input) {
    const text = input.trim();
    if (/^\d{9,16}$/.test(text)) return text;
    if (!/1688|\/product\//i.test(text)) return null;
    for (const re of PATTERNS) {
        const m = text.match(re);
        if (m) return m[1];
    }
    return null;
}
