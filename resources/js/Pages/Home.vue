<script setup>
import { computed } from 'vue';
import { Deferred, Head, Link, usePage, WhenVisible } from '@inertiajs/vue3';
import CategoryChips from '@/Components/CategoryChips.vue';
import GridSkeleton from '@/Components/GridSkeleton.vue';
import ProductGrid from '@/Components/ProductGrid.vue';
import ProductImage from '@/Components/ProductImage.vue';
import { bdt, waLink } from '@/lib/format';
import { saleBdt } from '@/lib/pricing';

const props = defineProps({
    featured: { type: Array, default: () => [] },
    sections: { type: Array, default: () => [] }, // [{ key, name, slug, icon }] — items arrive as props[key]
});

const page = usePage();
const s = computed(() => page.props.settings);

const STEPS = [
    ['🔎', 'Choose', 'Find products or paste a 1688 link'],
    ['💳', 'Pay', 'Product price by bKash / Nagad'],
    ['🛒', 'We buy', 'Our China team buys & checks'],
    ['🚚', 'Receive', 'Pay shipping by weight on delivery'],
];
const PERKS = [
    ['🏭', 'Factory prices', 'Direct from 1688 wholesale suppliers'],
    ['✅', 'Checked in China', 'Received and weighed at our warehouse'],
    ['🔒', 'Safe payment', 'bKash, Nagad or cash on delivery'],
    ['📦', 'All 64 districts', 'Home delivery anywhere in Bangladesh'],
];
const POSITIONS = ['top-2 left-0 -rotate-6', 'top-0 right-0 rotate-3 z-10', 'bottom-0 left-20 -rotate-2 z-20'];

// Banner photos: admin's featured products, else the first homepage row.
const banner = computed(() => {
    if (props.featured.length >= 3) return props.featured.slice(0, 3);
    const first = props.sections[0] ? page.props[props.sections[0].key] : null;
    return (first ?? []).slice(0, 3);
});
const items = (key) => page.props[key] ?? [];
</script>

<template>
    <Head>
        <title>{{ s.siteName }} — {{ s.tagline }}</title>
    </Head>
    <CategoryChips />
    <div class="space-y-6 px-3 py-3 md:px-5 md:py-5">
        <!-- Hero: pure CSS (no image) so it paints instantly -->
        <section class="grid gap-3 lg:grid-cols-[1fr_340px]">
            <div class="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand via-[#ec3b2f] to-[#ff7a45] p-5 text-white md:p-9">
                <p class="text-xs font-semibold tracking-[0.2em] text-white/80 uppercase">China → Bangladesh</p>
                <h1 class="mt-2 max-w-xl text-xl leading-tight font-extrabold sm:text-2xl md:text-[2.6rem] md:leading-[1.15]">
                    চায়না থেকে পাইকারি দামে পণ্য, সরাসরি আপনার দরজায়
                </h1>
                <p class="mt-3 hidden max-w-lg text-sm text-white/90 sm:block md:text-base">
                    Millions of products from 1688.com at factory prices. Pay the product price now — pay shipping when it arrives.
                </p>
                <div class="mt-5 flex flex-wrap gap-2">
                    <Link href="/how-to-order" class="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-brand shadow-sm hover:bg-white/90">
                        How to order
                    </Link>
                    <a
                        v-if="s.whatsapp"
                        :href="waLink(s.whatsapp)"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="rounded-lg bg-white/15 px-5 py-2.5 text-sm font-semibold ring-1 ring-white/40 hover:bg-white/25"
                    >
                        💬 WhatsApp {{ s.whatsapp }}
                    </a>
                </div>
                <dl class="mt-7 hidden max-w-xl grid-cols-3 gap-4 border-t border-white/25 pt-5 md:grid">
                    <div v-for="[v, l] in [['৳' + s.airRatePerKg, 'per kg by air'], ['৳' + s.seaRatePerKg, 'per kg by sea'], [s.advancePercent + '%', 'pay at order']]" :key="l">
                        <dt class="text-2xl font-extrabold">{{ v }}</dt>
                        <dd class="text-xs text-white/80">{{ l }}</dd>
                    </div>
                </dl>
                <div v-if="banner.length === 3" class="pointer-events-none absolute top-1/2 right-6 hidden h-[300px] w-[330px] -translate-y-1/2 xl:block" aria-hidden="true">
                    <div v-for="(p, i) in banner" :key="p.id" class="absolute w-[150px] overflow-hidden rounded-xl bg-white p-1.5 shadow-xl" :class="POSITIONS[i]">
                        <div class="relative aspect-square overflow-hidden rounded-lg bg-gray-100">
                            <ProductImage :src="p.mainImage" alt="" :size="220" class="absolute inset-0 h-full w-full object-cover" />
                        </div>
                        <p class="px-1 pt-1 text-sm font-bold text-brand">{{ bdt(saleBdt(p.priceCny, s, p)) }}</p>
                    </div>
                </div>
                <div class="pointer-events-none absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-white/10" />
                <div class="pointer-events-none absolute right-28 -top-16 h-40 w-40 rounded-full bg-white/10" />
            </div>

            <aside class="hidden flex-col rounded-2xl bg-white p-5 ring-1 ring-line lg:flex">
                <p class="font-bold">How it works</p>
                <ol class="mt-3 space-y-3">
                    <li v-for="([icon, title, text], i) in STEPS" :key="title" class="flex gap-3">
                        <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-base">{{ icon }}</span>
                        <span class="text-sm leading-tight">
                            <b class="block">{{ i + 1 }}. {{ title }}</b>
                            <span class="text-muted">{{ text }}</span>
                        </span>
                    </li>
                </ol>
                <div class="my-4 grid grid-cols-2 gap-2 border-t border-line pt-4 text-center text-xs">
                    <div class="rounded-lg bg-page p-2">
                        <p class="font-semibold">✈️ By Air</p>
                        <p class="text-muted">৳{{ s.airRatePerKg }}–{{ s.airRateSpecialPerKg }}/kg</p>
                    </div>
                    <div class="rounded-lg bg-page p-2">
                        <p class="font-semibold">🚢 By Sea</p>
                        <p class="text-muted">৳{{ s.seaRatePerKg }}–{{ s.seaRateSpecialPerKg }}/kg</p>
                    </div>
                </div>
                <Link href="/account/orders" class="mt-auto block rounded-lg bg-ink py-2.5 text-center text-sm font-semibold text-white hover:bg-black">
                    Track my order →
                </Link>
            </aside>
        </section>

        <section class="hidden grid-cols-4 gap-3 md:grid">
            <div v-for="[icon, title, text] in PERKS" :key="title" class="flex items-center gap-3 rounded-xl bg-white p-3.5 ring-1 ring-line">
                <span class="text-2xl" aria-hidden="true">{{ icon }}</span>
                <span class="text-sm leading-tight">
                    <b class="block">{{ title }}</b>
                    <span class="text-xs text-muted">{{ text }}</span>
                </span>
            </div>
        </section>

        <section v-if="featured.length">
            <h2 class="mb-2.5 flex items-center gap-2 border-l-4 border-brand pl-2.5 text-lg font-bold">⭐ Featured products</h2>
            <ProductGrid :items="featured" :priority-count="6" />
        </section>

        <template v-for="(c, i) in sections" :key="c.key">
            <!-- First row loads with the page (or right after); lower rows load when scrolled near. -->
            <component :is="i === 0 ? Deferred : WhenVisible" :data="c.key" v-bind="i === 0 ? {} : { buffer: 600 }">
                <template #fallback>
                    <section>
                        <div class="mb-2.5 h-7 w-48 animate-pulse rounded bg-gray-200" />
                        <GridSkeleton :count="i === 0 ? 12 : 6" />
                    </section>
                </template>
                <section v-if="items(c.key).length" :class="i === 0 ? '' : 'cv-auto'">
                    <div class="mb-2.5 flex items-end justify-between">
                        <h2 class="flex items-center gap-2 border-l-4 border-brand pl-2.5 text-lg font-bold">
                            <span aria-hidden="true">{{ c.icon }}</span>
                            {{ c.name }}
                        </h2>
                        <Link :href="`/category/${c.slug}`" class="text-sm font-medium text-brand hover:underline">View all ›</Link>
                    </div>
                    <ProductGrid :items="items(c.key)" :priority-count="i === 0 ? 5 : 0" />
                </section>
            </component>
        </template>
    </div>
</template>
