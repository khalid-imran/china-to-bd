<script setup>
import { ref } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import StatusBadge from '@/Components/orders/StatusBadge.vue';
import { bdt, formatDate } from '@/lib/format';
import { orderTotals } from '@/lib/orderStatus';

const props = defineProps({
    orders: { type: Array, required: true },
    tabs: { type: Array, required: true }, // [[key, label]]
    tab: { type: String, required: true },
    q: { type: String, default: '' },
    before: { type: Number, default: 0 },
    nextBefore: { type: Number, default: null },
});
const search = ref(props.q);
const link = (extra = {}) => {
    const qs = new URLSearchParams({ ...(props.tab !== 'all' ? { status: props.tab } : {}), ...(props.q ? { q: props.q } : {}), ...extra });
    return `/admin/orders${qs.toString() ? `?${qs}` : ''}`;
};
function submit() {
    router.get('/admin/orders', { ...(props.tab !== 'all' ? { status: props.tab } : {}), ...(search.value.trim() ? { q: search.value.trim() } : {}) });
}
</script>

<template>
    <Head title="Orders" />
    <div class="space-y-4">
        <div class="flex flex-wrap items-center gap-3">
            <h1 class="text-2xl font-bold">Orders</h1>
            <form class="ml-auto flex gap-2" @submit.prevent="submit">
                <input v-model="search" placeholder="Order no. or phone" class="rounded-md border border-line px-3 py-2 text-sm" />
                <button class="rounded-md bg-ink px-3 py-2 text-sm text-white">Search</button>
            </form>
        </div>

        <div class="flex gap-1 overflow-x-auto scrollbar-none">
            <Link
                v-for="[key, label] in tabs"
                :key="key"
                :href="key === 'all' ? '/admin/orders' : `/admin/orders?status=${key}`"
                class="shrink-0 rounded-full px-3 py-1.5 text-sm"
                :class="tab === key ? 'bg-brand text-white' : 'bg-white ring-1 ring-line hover:ring-brand'"
            >
                {{ label }}
            </Link>
        </div>

        <div class="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
            <table class="w-full min-w-[760px] text-sm">
                <thead class="bg-gray-50 text-left text-xs text-muted uppercase">
                    <tr>
                        <th class="p-3">Order</th>
                        <th class="p-3">Customer</th>
                        <th class="p-3">Date</th>
                        <th class="p-3">Ship</th>
                        <th class="p-3">Status</th>
                        <th class="p-3 text-right">Total</th>
                        <th class="p-3 text-right">Due</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-line">
                    <tr v-for="o in orders" :key="o.id" class="hover:bg-gray-50">
                        <td class="p-3"><Link :href="`/admin/orders/${o.id}`" class="font-semibold text-brand">#{{ o.orderNo }}</Link></td>
                        <td class="p-3">
                            {{ o.customerName }}
                            <span class="block text-xs text-muted">{{ o.phone }} · {{ o.district }}</span>
                        </td>
                        <td class="p-3 text-muted">{{ formatDate(o.createdAt) }}</td>
                        <td class="p-3">{{ o.shippingMethod === 'AIR' ? '✈️' : '🚢' }}</td>
                        <td class="p-3"><StatusBadge :status="o.status" /></td>
                        <td class="p-3 text-right">{{ bdt(orderTotals(o).total) }}</td>
                        <td class="p-3 text-right font-medium" :class="orderTotals(o).due > 0 ? 'text-brand' : 'text-muted'">{{ bdt(orderTotals(o).due) }}</td>
                    </tr>
                    <tr v-if="!orders.length">
                        <td colspan="7" class="p-8 text-center text-muted">No orders here.</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <div class="flex justify-between">
            <Link v-if="before" :href="link()" class="text-sm text-brand">← Newest</Link>
            <span v-else />
            <Link v-if="nextBefore" :href="link({ before: String(nextBefore) })" class="text-sm text-brand">Older orders →</Link>
        </div>
    </div>
</template>
