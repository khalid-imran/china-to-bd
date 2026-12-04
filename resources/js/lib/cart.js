// Cart kept in localStorage (no login needed to shop). One reactive store shared by every
// component; other browser tabs stay in sync through the "storage" event.
import { computed, reactive, watch } from 'vue';

const STORAGE_KEY = 'cart:v1'; // same key as the Next.js version; bump if the shape changes

function read() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed.lines)) return { lines: parsed.lines, shipping: parsed.shipping === 'SEA' ? 'SEA' : 'AIR' };
        }
    } catch {
        /* private mode / corrupted data */
    }
    return { lines: [], shipping: 'AIR' };
}

const state = reactive({ lines: [], shipping: 'AIR', ready: false });

function init() {
    if (state.ready || typeof window === 'undefined') return;
    Object.assign(state, read(), { ready: true });
    window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEY) Object.assign(state, read());
    });
    watch(
        () => [state.lines, state.shipping],
        () => {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines: state.lines, shipping: state.shipping }));
            } catch {
                /* quota / private mode */
            }
        },
        { deep: true },
    );
}

const count = computed(() => state.lines.reduce((a, l) => a + l.qty, 0));
const subtotal = computed(() => state.lines.reduce((a, l) => a + l.qty * l.unitBdt, 0));

const api = {
    state,
    count,
    subtotal,
    addLines(incoming) {
        const map = new Map(state.lines.map((l) => [l.key, l]));
        for (const l of incoming) {
            const prev = map.get(l.key);
            map.set(l.key, prev ? { ...l, qty: Math.min(9999, prev.qty + l.qty) } : l);
        }
        state.lines = [...map.values()];
    },
    setQty(key, qty) {
        state.lines = state.lines.map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(9999, qty)) } : l));
    },
    remove(key) {
        state.lines = state.lines.filter((l) => l.key !== key);
    },
    clear() {
        state.lines = [];
    },
    setShipping(m) {
        state.shipping = m === 'SEA' ? 'SEA' : 'AIR';
    },
};

export function useCart() {
    init();
    return api;
}
