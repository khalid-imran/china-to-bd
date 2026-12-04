<script setup>
import { computed, ref } from 'vue';
import { Head, Link, usePage } from '@inertiajs/vue3';
import ProductImage from '@/Components/ProductImage.vue';
import { cny, formatDate } from '@/lib/format';

/** Printable purchase list for the China team (+ a WhatsApp-ready text version). */
const props = defineProps({ order: { type: Object, required: true } });
const page = usePage();
const s = computed(() => page.props.settings);
const o = computed(() => props.order);

// Group by supplier so the China team can buy each shop's items together.
const bySupplier = computed(() => {
    const m = new Map();
    for (const it of props.order.items) {
        const k = it.vendorName || it.vendorId || 'Unknown supplier';
        m.set(k, [...(m.get(k) ?? []), it]);
    }
    return [...m.entries()];
});
const totalCny = computed(() => props.order.items.reduce((a, i) => a + i.unitCny * i.quantity, 0));
const totalQty = computed(() => props.order.items.reduce((a, i) => a + i.quantity, 0));

const text = computed(() =>
    [
        `🧾 ${s.value.siteName} order #${o.value.orderNo}`,
        `Shipping: ${o.value.shippingMethod === 'AIR' ? 'AIR ✈️' : 'SEA 🚢'} | Mark: ${o.value.orderNo}`,
        '',
        ...bySupplier.value.flatMap(([supplier, items]) => [
            `🏭 ${supplier}`,
            ...items.map((it, i) => `${i + 1}) ${it.sourceUrl}\n   ${it.skuLabel || 'default'} × ${it.quantity} @ ¥${it.unitCny.toFixed(2)}`),
            '',
        ]),
        `Total: ${totalQty.value} pcs · ¥${totalCny.value.toFixed(2)}`,
    ].join('\n'),
);

const print = () => window.print();
const copied = ref(false);
async function copy() {
    await navigator.clipboard.writeText(text.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
}
</script>

<template>
    <Head :title="`China sheet #${o.orderNo}`" />
    <div class="mx-auto max-w-4xl space-y-4 bg-white p-4 md:p-8 print:p-0">
        <div class="no-print flex flex-wrap items-center gap-2">
            <Link :href="`/admin/orders/${o.id}`" class="text-sm text-muted">← Back to order</Link>
            <span class="ml-auto" />
            <button type="button" class="rounded-md bg-[#25d366] px-3 py-2 text-sm font-semibold text-white hover:opacity-90" @click="copy">
                {{ copied ? '✓ Copied' : '📋 Copy for WhatsApp' }}
            </button>
            <button type="button" class="rounded-md bg-ink px-3 py-2 text-sm font-semibold text-white" @click="print">🖨️ Print / Save PDF</button>
        </div>

        <header class="flex items-start justify-between border-b-2 border-ink pb-3">
            <div>
                <h1 class="text-2xl font-bold">Purchase order #{{ o.orderNo }}</h1>
                <p class="text-sm">
                    {{ formatDate(o.createdAt) }} · Shipping: <b>{{ o.shippingMethod }}</b> · Shipping mark: <b>{{ o.orderNo }}</b>
                </p>
            </div>
            <div class="text-right text-sm">
                <p class="font-bold">{{ s.siteName }}</p>
                <p v-if="s.addressCn" class="max-w-56 text-xs">{{ s.addressCn }}</p>
            </div>
        </header>

        <section v-for="[supplier, items] in bySupplier" :key="supplier" class="break-inside-avoid">
            <h2 class="mb-2 font-semibold">🏭 {{ supplier }}</h2>
            <table class="w-full border-collapse text-sm">
                <thead>
                    <tr class="border-b border-ink text-left text-xs uppercase">
                        <th class="py-1.5 pr-2">Photo</th>
                        <th class="py-1.5 pr-2">Product / 1688 link</th>
                        <th class="py-1.5 pr-2">Variant</th>
                        <th class="py-1.5 pr-2 text-right">Qty</th>
                        <th class="py-1.5 pr-2 text-right">Unit</th>
                        <th class="py-1.5 text-right">Total</th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="it in items" :key="it.id" class="border-b border-line align-top">
                        <td class="py-2 pr-2">
                            <div class="relative h-16 w-16 overflow-hidden rounded bg-gray-100">
                                <ProductImage :src="it.image" alt="" :size="100" class="absolute inset-0 h-full w-full object-cover" />
                            </div>
                        </td>
                        <td class="py-2 pr-2">
                            <p class="line-clamp-2">{{ it.title }}</p>
                            <p class="text-xs break-all text-blue-700">{{ it.sourceUrl }}</p>
                        </td>
                        <td class="py-2 pr-2">{{ it.skuLabel || '—' }}</td>
                        <td class="py-2 pr-2 text-right font-bold">{{ it.quantity }}</td>
                        <td class="py-2 pr-2 text-right">{{ cny(it.unitCny) }}</td>
                        <td class="py-2 text-right">{{ cny(it.unitCny * it.quantity) }}</td>
                    </tr>
                </tbody>
            </table>
        </section>

        <p class="border-t-2 border-ink pt-2 text-right text-lg font-bold">{{ totalQty }} pcs · {{ cny(totalCny) }}</p>
        <p v-if="o.note" class="rounded bg-amber-50 p-2 text-sm">Customer note: {{ o.note }}</p>
    </div>
</template>
