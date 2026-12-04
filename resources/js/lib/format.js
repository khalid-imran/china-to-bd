const bdtFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Dhaka',
});

/** ৳1,25,000 style (South-Asian grouping). */
export const bdt = (n) => `৳${bdtFormatter.format(Math.round(Number(n) || 0))}`;
export const cny = (n) => `¥${Number(n || 0).toFixed(2)}`;
export const formatDate = (d) => (d ? dateFormatter.format(typeof d === 'string' ? new Date(d) : d) : '');

export function compactNumber(n) {
    if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
    return String(n);
}

/** WhatsApp chat link for a local number like 01712-345678. */
export const waLink = (n) => `https://wa.me/${String(n).replace(/[^\d]/g, '').replace(/^0/, '880')}`;
