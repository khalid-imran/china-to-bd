<script setup>
import { Head, Link, router } from '@inertiajs/vue3';
import StatusBadge from '@/Components/orders/StatusBadge.vue';
import { bdt, formatDate } from '@/lib/format';
import { orderTotals } from '@/lib/orderStatus';

defineProps({ orders: { type: Array, required: true } });
</script>

<template>
    <Head title="My orders">
        <meta name="robots" content="noindex" />
    </Head>
    <div class="px-3 py-4 md:px-5">
        <div class="mb-3 flex items-center justify-between">
            <h1 class="text-xl font-bold">My orders</h1>
            <button class="text-sm text-muted hover:text-brand" @click="router.post('/logout')">Sign out</button>
        </div>
        <p v-if="!orders.length" class="rounded-xl bg-white p-8 text-center text-muted ring-1 ring-line">
            No orders yet. <Link href="/" class="text-brand underline">Start shopping</Link>
        </p>
        <ul v-else class="divide-y divide-line overflow-hidden rounded-xl bg-white ring-1 ring-line">
            <li v-for="o in orders" :key="o.id">
                <Link :href="`/account/orders/${o.orderNo}`" class="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:bg-gray-50">
                    <span class="font-semibold">#{{ o.orderNo }}</span>
                    <StatusBadge :status="o.status" />
                    <span class="text-sm text-muted">{{ formatDate(o.createdAt) }}</span>
                    <span class="ml-auto text-sm">
                        Total <b>{{ bdt(orderTotals(o).total) }}</b>
                        <span v-if="orderTotals(o).due > 0" class="ml-2 text-brand">Due {{ bdt(orderTotals(o).due) }}</span>
                    </span>
                </Link>
            </li>
        </ul>
    </div>
</template>
