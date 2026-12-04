<script setup>
import { computed } from 'vue';
import { Deferred, Head, Link, usePage } from '@inertiajs/vue3';
import Gallery from '@/Components/product/Gallery.vue';
import PurchasePanel from '@/Components/product/PurchasePanel.vue';
import { compactNumber } from '@/lib/format';

const props = defineProps({
    id: { type: String, required: true },
    product: { type: Object, default: undefined }, // undefined while loading from 1688, null = not found
});
const page = usePage();
const s = computed(() => page.props.settings);
const p = computed(() => props.product);

const STEPS = [
    ['💳', 'Pay product price', 'Order and pay with bKash or Nagad.'],
    ['🛒', 'We buy in China', 'Our team orders from this supplier.'],
    ['⚖️', 'Checked & weighed', 'At our China warehouse, then shipped.'],
    ['🚚', 'Pay & receive', 'Pay shipping by weight at delivery.'],
];
</script>

<template>
    <Head :title="p ? p.title.slice(0, 70) : 'Product'">
        <meta v-if="p" property="og:image" :content="p.mainImage" />
    </Head>
    <div class="space-y-4 px-3 py-4 md:px-5">
        <Deferred data="product">
            <template #fallback>
                <div class="rounded-xl bg-white p-3 ring-1 ring-line md:p-5">
                    <div class="h-6 w-2/3 animate-pulse rounded bg-gray-200" />
                    <div class="mt-2 h-4 w-40 animate-pulse rounded bg-gray-100" />
                    <div class="mt-4 grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
                        <div class="aspect-square animate-pulse rounded-lg bg-gray-200" />
                        <div class="space-y-3">
                            <div class="h-16 animate-pulse rounded-lg bg-gray-100" />
                            <div class="h-48 animate-pulse rounded-lg bg-gray-100" />
                            <p class="text-sm text-muted">Loading product details from 1688…</p>
                        </div>
                    </div>
                </div>
            </template>

            <div v-if="!p" class="rounded-xl bg-white p-10 text-center ring-1 ring-line">
                <p class="text-4xl">🔍</p>
                <p class="mt-2 font-semibold">Product not found</p>
                <p class="mt-1 text-sm text-muted">This item (#{{ id }}) is no longer available, or could not be loaded right now.</p>
                <Link href="/" class="mt-4 inline-block rounded-md bg-brand px-5 py-2 text-sm font-semibold text-white">Back to shop</Link>
            </div>

            <template v-else>
                <div class="rounded-xl bg-white p-3 ring-1 ring-line md:p-5">
                    <h1 class="text-base leading-snug font-semibold md:text-lg">{{ p.title }}</h1>
                    <div class="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span v-if="p.sold" class="rounded bg-brand-soft px-2 py-0.5 font-semibold text-brand">{{ compactNumber(p.sold) }} sold</span>
                        <span v-if="p.vendorScore">Seller level {{ p.vendorScore }}</span>
                        <span>Item #{{ p.id }}</span>
                    </div>
                    <p v-if="p.partial" class="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
                        Colour/size options for this item will be confirmed by our team after you order. Add a note at checkout if you need a specific variant.
                    </p>
                    <div class="mt-4 grid gap-5 lg:grid-cols-[minmax(0,420px)_1fr]">
                        <Gallery :images="p.images" :title="p.title" />
                        <PurchasePanel :product="p" />
                    </div>
                </div>

                <div class="grid gap-4 lg:grid-cols-[320px_1fr]">
                    <div class="space-y-4">
                        <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                            <h2 class="mb-3 font-semibold">Supplier</h2>
                            <p class="flex items-center gap-2 text-sm">
                                <span class="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft">🏭</span>
                                <span class="min-w-0">
                                    <span class="block truncate font-medium">{{ p.supplierName }}</span>
                                    <span class="text-xs text-muted">Ships from China<template v-if="p.vendorScore"> · level {{ p.vendorScore }}</template></span>
                                </span>
                            </p>
                            <dl class="mt-3 grid grid-cols-2 gap-2 text-center text-xs">
                                <div class="rounded-lg bg-page p-2">
                                    <dt class="text-muted">Min. order</dt>
                                    <dd class="font-semibold">{{ p.minOrderQty }} pc{{ p.minOrderQty > 1 ? 's' : '' }}</dd>
                                </div>
                                <div class="rounded-lg bg-page p-2">
                                    <dt class="text-muted">Est. weight</dt>
                                    <dd class="font-semibold">{{ p.weightKg ? `${p.weightKg} kg` : '—' }}</dd>
                                </div>
                            </dl>
                        </section>
                        <section class="rounded-xl bg-white p-4 text-sm ring-1 ring-line">
                            <h2 class="mb-2 font-semibold">Shipping & payment</h2>
                            <dl class="divide-y divide-line">
                                <div
                                    v-for="[k, v] in [
                                        ['Pay at order', `${s.advancePercent}% of product price`],
                                        ['✈️ By air (7–14 days)', `৳${s.airRatePerKg} / ৳${s.airRateSpecialPerKg} per kg`],
                                        ['🚢 By sea (30–45 days)', `৳${s.seaRatePerKg} / ৳${s.seaRateSpecialPerKg} per kg`],
                                        ['Shipping paid', 'on delivery, by real weight'],
                                        ['Payment', 'bKash · Nagad · Cash'],
                                    ]"
                                    :key="k"
                                    class="flex justify-between gap-3 py-1.5"
                                >
                                    <dt class="text-muted">{{ k }}</dt>
                                    <dd class="text-right font-medium">{{ v }}</dd>
                                </div>
                            </dl>
                        </section>
                    </div>

                    <div class="space-y-4">
                        <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                            <h2 class="mb-3 font-semibold">How your order works</h2>
                            <ol class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                                <li v-for="([icon, title, text], i) in STEPS" :key="title" class="rounded-lg bg-page p-3 text-sm">
                                    <span class="text-xl">{{ icon }}</span>
                                    <b class="mt-1 block">{{ i + 1 }}. {{ title }}</b>
                                    <span class="text-xs text-muted">{{ text }}</span>
                                </li>
                            </ol>
                        </section>
                        <section v-if="p.specs?.length" class="rounded-xl bg-white p-4 ring-1 ring-line">
                            <h2 class="mb-3 font-semibold">Specifications</h2>
                            <dl class="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                                <div v-for="(sp, i) in p.specs" :key="i" class="flex gap-2 border-b border-line pb-2">
                                    <dt class="w-32 shrink-0 text-muted">{{ sp.name }}</dt>
                                    <dd>{{ sp.value }}</dd>
                                </div>
                            </dl>
                        </section>
                    </div>
                </div>
            </template>
        </Deferred>
    </div>
</template>
