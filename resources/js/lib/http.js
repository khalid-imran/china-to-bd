// Small JSON helper for the few endpoints that aren't Inertia pages (infinite scroll,
// checkout quote, image upload). Sends Laravel's CSRF token.
// The XSRF-TOKEN cookie is always current (it changes after sign-in/out); the meta tag is the fallback.
function csrfHeaders() {
    const cookie = document.cookie.split('; ').find((c) => c.startsWith('XSRF-TOKEN='));
    if (cookie) return { 'X-XSRF-TOKEN': decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) };
    return { 'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ?? '' };
}

export async function getJson(url) {
    const res = await fetch(url, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
}

export async function postJson(url, body) {
    const isForm = body instanceof FormData;
    const res = await fetch(url, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...csrfHeaders(),
            ...(isForm ? {} : { 'Content-Type': 'application/json' }),
        },
        body: isForm ? body : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 419) throw new Error('Your session expired. Please refresh the page.');
    if (!res.ok && !data.error) {
        const first = data.errors ? Object.values(data.errors)[0]?.[0] : null;
        throw new Error(first || data.message || `HTTP ${res.status}`);
    }
    return data;
}
