<script setup>
import { computed } from 'vue';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import ProductImage from '@/Components/ProductImage.vue';
import { bdt, cny, formatDate } from '@/lib/format';
import { saleBdt } from '@/lib/pricing';

defineProps({
    pending: { type: Array, required: true },
    kept: { type: Array, required: true },
});
const page = usePage();
const s = computed(() => page.props.settings);
const opts = { preserveScroll: true };
const accept = (id) => router.post(`/admin/price-changes/${id}/accept`, {}, opts);
const keep = (id) => router.post(`/admin/price-changes/${id}/keep`, {}, opts);
const acceptAll = () => router.post('/admin/price-changes/accept-all', {}, opts);

function change(p) {
    const oldCny = p.heldPriceCny ?? p.priceCny;
    const diff = ((p.priceCny - oldCny) / oldCny) * 100;
    return { oldCny, newCny: p.priceCny, diff, up: diff > 0 };
}
</script>

<template>
    <Head title="Price changes" />
    <div class="max-w-5xl space-y-5">
        <div class="flex flex-wrap items-end gap-3">
            <div>
                <h1 class="text-2xl font-bold">Price changes</h1>
                <p class="text-sm text-muted">When 1688 changes a price, customers keep paying the <b>old price</b> until you decide here.</p>
            </div>
            <button v-if="pending.length > 1" class="ml-auto rounded-md bg-ink px-3 py-2 text-sm font-semibold text-white" @click="acceptAll">
                Accept all new prices ({{ pending.length }})
            </button>
        </div>

        <section class="overflow-hidden rounded-xl bg-white ring-1 ring-line">
            <h2 class="border-b border-line p-4 font-semibold">Waiting for your decision ({{ pending.length }})</h2>
            <p v-if="!pending.length" class="p-6 text-center text-sm text-muted">✓ No price changes to review.</p>
            <ul class="divide-y divide-line">
                <li v-for="p in pending" :key="p.id" class="flex flex-wrap items-center gap-4 p-4">
                    <div class="relative h-14 w-14 shrink-0 overflow-hidden rounded bg-gray-100">
                        <ProductImage :src="p.mainImage" alt="" :size="100" class="absolute inset-0 h-full w-full object-cover" />
                    </div>
                    <div class="min-w-0 flex-1">
                        <Link :href="`/admin/products/${p.id}`" class="line-clamp-1 font-medium hover:text-brand">{{ p.title }}</Link>
                        <p class="text-xs text-muted">#{{ p.id }} · changed {{ formatDate(p.priceChangedAt) }}</p>
                    </div>
                    <div class="text-sm">
                        <p>
                            <span class="text-muted line-through">{{ cny(change(p).oldCny) }}</span> → <b>{{ cny(change(p).newCny) }}</b>
                            <span class="rounded px-1.5 text-xs font-semibold" :class="change(p).up ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'">
                                {{ change(p).up ? '▲' : '▼' }} {{ Math.abs(change(p).diff).toFixed(1) }}%
                            </span>
                        </p>
                        <p class="text-xs text-muted">
                            Customer price {{ bdt(saleBdt(change(p).oldCny, s, p)) }} → {{ bdt(saleBdt(change(p).newCny, s, p)) }}
                            {{ p.fixedPriceBdt ? ' (fixed price set — unchanged)' : '' }}
                        </p>
                    </div>
                    <div class="flex gap-2">
                        <button class="rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-white" @click="accept(p.id)">Accept new price</button>
                        <button class="rounded-md px-3 py-1.5 text-xs font-semibold ring-1 ring-line hover:ring-brand" @click="keep(p.id)">Keep old price</button>
                    </div>
                </li>
            </ul>
        </section>

        <section v-if="kept.length" class="overflow-hidden rounded-xl bg-white ring-1 ring-line">
            <h2 class="border-b border-line p-4 font-semibold">Kept at old price ({{ kept.length }})</h2>
            <ul class="divide-y divide-line text-sm">
                <li v-for="p in kept" :key="p.id" class="flex flex-wrap items-center gap-3 px-4 py-2.5">
                    <Link :href="`/admin/products/${p.id}`" class="line-clamp-1 min-w-0 flex-1 hover:text-brand">{{ p.title }}</Link>
                    <span class="text-muted">selling at {{ cny(p.heldPriceCny) }} · 1688 now {{ cny(p.priceCny) }}</span>
                    <button class="rounded-md px-2.5 py-1 text-xs ring-1 ring-line hover:ring-brand" @click="accept(p.id)">Use 1688 price</button>
                </li>
            </ul>
        </section>
    </div>
</template>
