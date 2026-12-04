<script setup>
import { computed } from 'vue';
import { Head, usePage } from '@inertiajs/vue3';
import { bdt } from '@/lib/format';

const page = usePage();
const s = computed(() => page.props.settings);
const steps = computed(() => [
    ['🔎', 'Find a product', 'Search by name, paste a 1688 link, or upload a photo to find similar products.'],
    ['🎨', 'Choose variants', 'Pick colour, size and quantity. Buying more of one product lowers the unit price.'],
    ['💳', 'Pay the product price', `Pay ${s.value.advancePercent}% of the product price with bKash or Nagad and submit the Transaction ID.`],
    ['🛒', 'We buy in China', 'Our China team buys from the supplier and collects it at our warehouse, where it is weighed.'],
    [
        '✈️',
        'Shipping to Bangladesh',
        `By air (৳${s.value.airRatePerKg}–${s.value.airRateSpecialPerKg}/kg, 7–14 days) or by sea (৳${s.value.seaRatePerKg}–${s.value.seaRateSpecialPerKg}/kg, 30–45 days).`,
    ],
    ['🚚', 'Pay shipping & receive', 'When it arrives, pay the shipping charge by weight and we deliver to your door.'],
]);
</script>

<template>
    <Head title="How to order" />
    <div class="mx-auto max-w-3xl px-3 py-6">
        <h1 class="text-2xl font-bold">How to order</h1>
        <p class="mt-1 text-muted">কীভাবে অর্ডার করবেন — ৬টি সহজ ধাপ</p>
        <ol class="mt-5 space-y-3">
            <li v-for="([icon, title, text], i) in steps" :key="title" class="flex gap-4 rounded-xl bg-white p-4 ring-1 ring-line">
                <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xl">{{ icon }}</span>
                <div>
                    <p class="font-semibold">{{ i + 1 }}. {{ title }}</p>
                    <p class="text-sm text-muted">{{ text }}</p>
                </div>
            </li>
        </ol>
        <p v-if="s.minOrderBdt > 0" class="mt-4 text-sm text-muted">Minimum order: {{ bdt(s.minOrderBdt) }}</p>
    </div>
</template>
