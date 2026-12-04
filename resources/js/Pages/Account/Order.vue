<script setup>
import { computed } from 'vue';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import ProductImage from '@/Components/ProductImage.vue';
import PaymentForm from '@/Components/orders/PaymentForm.vue';
import StatusBadge from '@/Components/orders/StatusBadge.vue';
import Timeline from '@/Components/orders/Timeline.vue';
import TotalsTable from '@/Components/orders/TotalsTable.vue';
import { bdt, formatDate } from '@/lib/format';
import { orderTotals } from '@/lib/orderStatus';

const props = defineProps({
    order: { type: Object, required: true },
    isNew: { type: Boolean, default: false },
});
const page = usePage();
const s = computed(() => page.props.settings);
const t = computed(() => orderTotals(props.order));
const pendingPayment = computed(() => props.order.payments.find((p) => p.status === 'PENDING'));
const canPay = computed(
    () => !pendingPayment.value && props.order.status !== 'CANCELLED' && (t.value.advanceDue > 0 || (props.order.shippingCharge > 0 && t.value.due > 0)),
);
const payAmount = computed(() => (t.value.advanceDue > 0 ? t.value.advanceDue : t.value.due));

function cancel() {
    if (window.confirm('Cancel this order?')) router.post(`/account/orders/${props.order.orderNo}/cancel`, {}, { preserveScroll: true });
}
</script>

<template>
    <Head :title="`Order #${order.orderNo}`">
        <meta name="robots" content="noindex" />
    </Head>
    <div class="space-y-4 px-3 py-4 md:px-5">
        <p v-if="isNew" class="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 ring-1 ring-emerald-200">
            🎉 Order placed! {{ t.advanceDue > 0 ? 'Complete the payment below to confirm it.' : '' }}
        </p>

        <div class="flex flex-wrap items-center gap-3">
            <h1 class="text-xl font-bold">Order #{{ order.orderNo }}</h1>
            <StatusBadge :status="order.status" />
            <span class="text-sm text-muted">{{ formatDate(order.createdAt) }}</span>
            <Link href="/account/orders" class="ml-auto text-sm text-brand">← All orders</Link>
        </div>

        <section class="rounded-xl bg-white p-4 ring-1 ring-line">
            <Timeline :status="order.status" :events="order.events" />
        </section>

        <div class="grid gap-4 lg:grid-cols-[1fr_340px]">
            <div class="space-y-4">
                <section v-if="canPay" class="rounded-xl bg-white p-4 ring-1 ring-line">
                    <h2 class="mb-3 font-semibold">{{ t.advanceDue > 0 ? 'Pay to confirm your order' : 'Pay the remaining amount' }}</h2>
                    <PaymentForm :order-no="order.orderNo" :amount="payAmount" :bkash="s.bkashNumber" :nagad="s.nagadNumber" />
                </section>
                <p v-if="pendingPayment" class="rounded-xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-200">
                    We received your {{ pendingPayment.method }} payment of {{ bdt(pendingPayment.amount) }} (TrxID {{ pendingPayment.trxId }}). Verification is in progress.
                </p>

                <section class="overflow-hidden rounded-xl bg-white ring-1 ring-line">
                    <h2 class="border-b border-line p-4 font-semibold">Items</h2>
                    <ul class="divide-y divide-line">
                        <li v-for="it in order.items" :key="it.id" class="flex gap-3 p-3">
                            <Link :href="`/product/${it.productId}`" class="relative h-16 w-16 shrink-0 overflow-hidden rounded bg-gray-100">
                                <ProductImage :src="it.image" alt="" :size="100" class="absolute inset-0 h-full w-full object-cover" />
                            </Link>
                            <div class="min-w-0 flex-1 text-sm">
                                <p class="line-clamp-2">{{ it.title }}</p>
                                <p v-if="it.skuLabel" class="text-xs text-muted">{{ it.skuLabel }}</p>
                                <p class="text-xs text-muted">{{ it.quantity }} × {{ bdt(it.unitBdt) }}</p>
                            </div>
                            <p class="text-sm font-semibold">{{ bdt(it.lineBdt) }}</p>
                        </li>
                    </ul>
                </section>
            </div>

            <aside class="h-fit space-y-4">
                <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                    <h2 class="mb-2 font-semibold">Payment</h2>
                    <TotalsTable :order="order" />
                </section>
                <section class="rounded-xl bg-white p-4 text-sm ring-1 ring-line">
                    <h2 class="mb-2 font-semibold">Delivery to</h2>
                    <p>{{ order.customerName }}</p>
                    <p>{{ order.phone }}</p>
                    <p class="text-muted">{{ order.address }}, {{ order.district }}</p>
                </section>
                <button
                    v-if="order.status === 'PENDING_PAYMENT' && !pendingPayment"
                    class="w-full rounded-md py-2 text-sm text-red-600 ring-1 ring-red-200 hover:bg-red-50"
                    @click="cancel"
                >
                    Cancel order
                </button>
            </aside>
        </div>
    </div>
</template>
