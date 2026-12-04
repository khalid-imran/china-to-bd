<script setup>
import { computed } from 'vue';
import { Head, useForm } from '@inertiajs/vue3';
import FormActions from '@/Components/admin/FormActions.vue';

const props = defineProps({ values: { type: Object, required: true } });
const form = useForm({ ...props.values });
const example = computed(() => Math.ceil(10 * Number(form.cnyRate || 0) * (1 + Number(form.markupPercent || 0) / 100)));
const save = () => form.post('/admin/settings', { preserveScroll: true });

const PRICING = [
    ['cnyRate', '1 CNY = ? BDT', 'number', '0.001', 'Exchange rate your China partner charges'],
    ['markupPercent', 'Markup %', 'number', '0.01', 'Added on top of the converted price'],
    ['advancePercent', 'Pay now %', 'number', '1', 'Share of product price paid at checkout'],
    ['minOrderBdt', 'Minimum order ৳', 'number', '1', ''],
];
const SHIPPING = [
    ['airRatePerKg', 'Air — regular ৳', 'number', '1', ''],
    ['airRateSpecialPerKg', 'Air — special ৳', 'number', '1', 'Electronics, cosmetics, branded'],
    null,
    ['seaRatePerKg', 'Sea — regular ৳', 'number', '1', ''],
    ['seaRateSpecialPerKg', 'Sea — special ৳', 'number', '1', ''],
    ['seaMinKg', 'Sea minimum kg', 'number', '1', ''],
];
const CONTACT = [
    ['bkashNumber', 'bKash number'],
    ['nagadNumber', 'Nagad number'],
    ['phone', 'Phone'],
    ['whatsapp', 'WhatsApp'],
    ['email', 'Email'],
    null,
    ['addressBd', 'Bangladesh office address'],
    ['addressCn', 'China warehouse address'],
];
const input = 'mt-1 w-full rounded-md border border-line px-3 py-2 text-sm';
</script>

<template>
    <Head title="Settings" />
    <div class="max-w-4xl space-y-4">
        <h1 class="text-2xl font-bold">Settings</h1>
        <form class="space-y-5" @submit.prevent="save">
            <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                <h2 class="mb-3 font-semibold">Pricing</h2>
                <div class="grid gap-3 sm:grid-cols-3">
                    <label v-for="[name, label, type, step, hint] in PRICING" :key="name" class="text-sm">
                        {{ label }}
                        <input v-model="form[name]" :type="type" :step="step" :class="input" />
                        <span v-if="hint" class="mt-0.5 block text-xs text-muted">{{ hint }}</span>
                    </label>
                </div>
                <p class="mt-3 rounded-md bg-gray-50 p-2 text-xs text-muted">Selling price = CNY price × rate × (1 + markup%). Example: ¥10 → ৳{{ example }}</p>
            </section>

            <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                <h2 class="mb-3 font-semibold">Shipping rates (per kg)</h2>
                <div class="grid gap-3 sm:grid-cols-3">
                    <template v-for="(f, i) in SHIPPING" :key="i">
                        <span v-if="!f" />
                        <label v-else class="text-sm">
                            {{ f[1] }}
                            <input v-model="form[f[0]]" :type="f[2]" :step="f[3]" :class="input" />
                            <span v-if="f[4]" class="mt-0.5 block text-xs text-muted">{{ f[4] }}</span>
                        </label>
                    </template>
                </div>
                <label class="mt-3 block text-sm">
                    Shipping notice (shown on every product page)
                    <textarea v-model="form.shippingNotice" rows="3" :class="input" />
                </label>
            </section>

            <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                <h2 class="mb-3 font-semibold">Payments & contact</h2>
                <div class="grid gap-3 sm:grid-cols-2">
                    <template v-for="(f, i) in CONTACT" :key="i">
                        <span v-if="!f" />
                        <label v-else class="text-sm">{{ f[1] }}<input v-model="form[f[0]]" :class="input" /></label>
                    </template>
                </div>
            </section>

            <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                <h2 class="mb-3 font-semibold">Store</h2>
                <div class="grid gap-3 sm:grid-cols-2">
                    <label class="text-sm">Store name<input v-model="form.siteName" :class="input" /></label>
                    <label class="text-sm">Tagline<input v-model="form.tagline" :class="input" /></label>
                </div>
            </section>
            <FormActions :form="form" label="Save settings" />
        </form>
    </div>
</template>
