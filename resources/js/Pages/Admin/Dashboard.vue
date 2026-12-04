<script setup>
import { Head, Link } from '@inertiajs/vue3';
import StatusBadge from '@/Components/orders/StatusBadge.vue';
import { bdt, formatDate } from '@/lib/format';

defineProps({
    cards: { type: Array, required: true }, // [{ label, value, href?, hot?, sub? }]
    recent: { type: Array, required: true },
    offline: { type: String, default: null },
    savedProducts: { type: Number, default: 0 },
});
</script>

<template>
    <Head title="Admin" />
    <div class="space-y-6">
        <div class="flex flex-wrap items-center gap-3">
            <h1 class="text-2xl font-bold">Dashboard</h1>
            <Link
                href="/admin/products"
                class="ml-auto rounded-full px-3 py-1.5 text-xs font-medium ring-1"
                :class="offline ? 'bg-amber-50 text-amber-900 ring-amber-200' : 'bg-emerald-50 text-emerald-800 ring-emerald-200'"
            >
                <template v-if="offline">● 1688 API offline — {{ offline }}. Store uses {{ savedProducts.toLocaleString() }} saved products.</template>
                <template v-else>● 1688 API online · {{ savedProducts.toLocaleString() }} products saved</template>
            </Link>
        </div>
        <div class="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
            <component :is="card.href ? Link : 'div'" v-for="card in cards" :key="card.label" :href="card.href">
                <div class="h-full rounded-xl bg-white p-4 ring-1" :class="card.hot ? 'ring-brand' : 'ring-line'">
                    <p class="text-xs text-muted">{{ card.label }}</p>
                    <p class="mt-1 text-2xl font-bold" :class="{ 'text-brand': card.hot }">{{ card.value }}</p>
                    <p v-if="card.sub" class="text-xs text-muted">{{ card.sub }}</p>
                </div>
            </component>
        </div>

        <section class="overflow-hidden rounded-xl bg-white ring-1 ring-line">
            <div class="flex items-center justify-between border-b border-line p-4">
                <h2 class="font-semibold">Latest orders</h2>
                <Link href="/admin/orders" class="text-sm text-brand">All orders →</Link>
            </div>
            <table class="w-full text-sm">
                <tbody class="divide-y divide-line">
                    <tr v-for="o in recent" :key="o.id" class="hover:bg-gray-50">
                        <td class="p-3"><Link :href="`/admin/orders/${o.id}`" class="font-semibold text-brand">#{{ o.orderNo }}</Link></td>
                        <td class="p-3">{{ o.customerName }}</td>
                        <td class="hidden p-3 text-muted md:table-cell">{{ formatDate(o.createdAt) }}</td>
                        <td class="p-3"><StatusBadge :status="o.status" /></td>
                        <td class="p-3 text-right font-medium">{{ bdt(o.productTotal) }}</td>
                    </tr>
                    <tr v-if="!recent.length">
                        <td class="p-6 text-center text-muted">No orders yet.</td>
                    </tr>
                </tbody>
            </table>
        </section>
    </div>
</template>
