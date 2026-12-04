<script setup>
import { computed } from 'vue';
import { bdt } from '@/lib/format';
import { orderTotals } from '@/lib/orderStatus';

const props = defineProps({ order: { type: Object, required: true } });
const t = computed(() => orderTotals(props.order));
</script>

<template>
    <div class="text-sm">
        <div class="flex justify-between py-1"><span class="text-muted">Product total</span><span>{{ bdt(order.productTotal) }}</span></div>
        <div class="flex justify-between py-1">
            <span class="text-muted">China local delivery</span><span>{{ order.chinaLocalFee ? bdt(order.chinaLocalFee) : '—' }}</span>
        </div>
        <div class="flex justify-between py-1">
            <span class="text-muted">Shipping ({{ order.shippingMethod === 'AIR' ? 'air' : 'sea' }}, ৳{{ order.shipRatePerKg }}/kg)</span>
            <span>{{ order.weightKg ? `${bdt(order.shippingCharge)} · ${order.weightKg} kg` : 'after weighing' }}</span>
        </div>
        <div class="mt-1 flex justify-between border-t border-line py-1 pt-2 font-semibold text-ink"><span>Total</span><span>{{ bdt(t.total) }}</span></div>
        <div class="flex justify-between py-1"><span class="text-muted">Paid</span><span>{{ bdt(order.paidAmount) }}</span></div>
        <div class="flex justify-between pt-1 text-base font-bold"><span>Due</span><span class="text-brand">{{ bdt(t.due) }}</span></div>
    </div>
</template>
