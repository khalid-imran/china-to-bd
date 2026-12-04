<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import ProductImage from '@/Components/ProductImage.vue';
import { useCart } from '@/lib/cart';
import { bdt } from '@/lib/format';
import { postJson } from '@/lib/http';

const props = defineProps({
    defaultName: { type: String, default: '' },
    defaultPhone: { type: String, default: '' },
    districts: { type: Array, required: true },
});
const page = usePage();
const s = computed(() => page.props.settings);
const rates = computed(() => ({ AIR: s.value.airRatePerKg, SEA: s.value.seaRatePerKg }));
const cart = useCart();

const form = reactive({ name: props.defaultName, phone: props.defaultPhone, district: '', address: '', note: '' });
const quote = ref(null);
const error = ref('');
const loading = ref(false);
const placing = ref(false);

const payload = computed(() => cart.state.lines.map((l) => ({ productId: l.productId, skuId: l.skuId, qty: l.qty })));
const advance = computed(() => (quote.value ? Math.ceil((quote.value.productTotal * s.value.advancePercent) / 100) : 0));

// Exact server prices (re-checked against saved product data) whenever the cart changes.
watch(
    () => [cart.state.ready, JSON.stringify(payload.value)],
    async ([ready]) => {
        if (!ready || !payload.value.length) return;
        loading.value = true;
        try {
            quote.value = await postJson('/checkout/quote', { cart: payload.value });
        } catch (e) {
            error.value = e.message;
        } finally {
            loading.value = false;
        }
    },
    { immediate: true },
);

async function submit() {
    error.value = '';
    placing.value = true;
    try {
        const res = await postJson('/checkout', { cart: payload.value, ...form, shipping: cart.state.shipping });
        if (res.ok) {
            cart.clear();
            router.visit(`/account/orders/${res.orderNo}?new=1`, { replace: true });
        } else {
            error.value = res.error;
            if (res.quote) quote.value = res.quote;
        }
    } catch (e) {
        error.value = e.message;
    } finally {
        placing.value = false;
    }
}

const input = 'w-full rounded-md border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';
</script>

<template>
    <Head title="Checkout">
        <meta name="robots" content="noindex" />
    </Head>
    <div class="px-3 py-4 md:px-5">
        <h1 class="mb-3 text-xl font-bold">Checkout</h1>
        <p v-if="cart.state.ready && !cart.state.lines.length" class="rounded-xl bg-white p-8 text-center text-muted ring-1 ring-line">
            Your cart is empty. <Link href="/" class="text-brand underline">Continue shopping</Link>
        </p>
        <form v-else class="grid gap-4 lg:grid-cols-[1fr_360px]" @submit.prevent="submit">
            <div class="space-y-4">
                <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                    <h2 class="mb-3 font-semibold">Delivery details</h2>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <label class="text-sm">
                            Receiver name
                            <input v-model="form.name" required :class="[input, 'mt-1']" autocomplete="name" />
                        </label>
                        <label class="text-sm">
                            Mobile number
                            <input v-model="form.phone" required inputmode="tel" placeholder="01XXXXXXXXX" :class="[input, 'mt-1']" autocomplete="tel" />
                        </label>
                        <label class="text-sm">
                            District
                            <select v-model="form.district" required :class="[input, 'mt-1']">
                                <option value="" disabled>Select district</option>
                                <option v-for="d in districts" :key="d">{{ d }}</option>
                            </select>
                        </label>
                        <label class="text-sm sm:col-span-2">
                            Full address
                            <textarea v-model="form.address" required rows="2" placeholder="House, road, area, thana" :class="[input, 'mt-1']" autocomplete="street-address" />
                        </label>
                        <label class="text-sm sm:col-span-2">
                            Note (optional)
                            <input v-model="form.note" :class="[input, 'mt-1']" placeholder="Anything we should know" />
                        </label>
                    </div>
                </section>

                <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                    <h2 class="mb-3 font-semibold">Shipping method</h2>
                    <div class="grid grid-cols-2 gap-2">
                        <button
                            v-for="m in ['AIR', 'SEA']"
                            :key="m"
                            type="button"
                            class="rounded-lg p-3 text-left ring-2"
                            :class="cart.state.shipping === m ? 'bg-brand-soft ring-brand' : 'ring-line'"
                            @click="cart.setShipping(m)"
                        >
                            <p class="font-semibold">{{ m === 'AIR' ? '✈️ By Air · 7–14 days' : '🚢 By Sea · 30–45 days' }}</p>
                            <p class="text-xs text-muted">from ৳{{ rates[m] }}/kg{{ m === 'SEA' ? ` · min ${s.seaMinKg} kg` : '' }} — paid on delivery</p>
                        </button>
                    </div>
                </section>

                <section class="rounded-xl bg-white ring-1 ring-line">
                    <h2 class="border-b border-line p-4 font-semibold">Items</h2>
                    <div v-if="loading && !quote" class="m-4 h-24 animate-pulse rounded bg-gray-100" />
                    <ul class="divide-y divide-line">
                        <li v-for="l in quote?.lines ?? []" :key="`${l.productId}:${l.skuId ?? ''}`" class="flex gap-3 p-3">
                            <div class="relative h-14 w-14 shrink-0 overflow-hidden rounded bg-gray-100">
                                <ProductImage :src="l.image" alt="" :size="100" class="absolute inset-0 h-full w-full object-cover" />
                            </div>
                            <div class="min-w-0 flex-1 text-sm">
                                <p class="line-clamp-1">{{ l.title }}</p>
                                <p v-if="l.skuLabel" class="text-xs text-muted">{{ l.skuLabel }}</p>
                                <p class="text-xs text-muted">{{ l.qty }} × {{ bdt(l.unitBdt) }}</p>
                            </div>
                            <p class="text-sm font-semibold">{{ bdt(l.lineBdt) }}</p>
                        </li>
                    </ul>
                    <div v-if="quote?.problems.length" class="m-3 rounded-md bg-red-50 p-3 text-sm text-red-700">
                        <p v-for="(p, i) in quote.problems" :key="i">• {{ p.reason }}</p>
                        <Link href="/cart" class="mt-1 inline-block font-semibold underline">Update cart</Link>
                    </div>
                </section>
            </div>

            <aside class="h-fit space-y-2.5 rounded-xl bg-white p-4 ring-1 ring-line lg:sticky lg:top-20">
                <h2 class="font-semibold">Payment summary</h2>
                <div class="flex justify-between gap-2 text-sm">
                    <span class="text-muted">Product total</span><span class="font-medium">{{ quote ? bdt(quote.productTotal) : '…' }}</span>
                </div>
                <div v-if="quote?.estWeightKg" class="flex justify-between gap-2 text-sm">
                    <span class="text-muted">Est. weight</span><span class="font-medium">≈ {{ quote.estWeightKg }} kg</span>
                </div>
                <div class="flex justify-between gap-2 text-sm">
                    <span class="text-muted">Pay now ({{ s.advancePercent }}%)</span><span class="font-bold text-brand">{{ quote ? bdt(advance) : '…' }}</span>
                </div>
                <div class="flex justify-between gap-2 text-sm">
                    <span class="text-muted">Pay on delivery</span>
                    <span class="font-medium">{{ quote ? `${bdt(quote.productTotal - advance)} + shipping` : '…' }}</span>
                </div>
                <p class="rounded-md bg-amber-50 p-2.5 text-xs text-amber-900">
                    Shipping (৳{{ rates[cart.state.shipping] }}/kg) and any China local delivery charge are added after your parcel is weighed at our China warehouse.
                </p>
                <p v-if="error" class="rounded-md bg-red-50 p-2.5 text-sm text-red-700">{{ error }}</p>
                <button
                    type="submit"
                    :disabled="placing || loading || !quote || !quote.lines.length || quote.problems.length > 0"
                    class="w-full rounded-md bg-brand py-3 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40"
                >
                    {{ placing ? 'Placing order…' : 'Place order' }}
                </button>
                <p class="text-center text-[11px] text-muted">You will pay with bKash / Nagad on the next page.</p>
            </aside>
        </form>
    </div>
</template>
