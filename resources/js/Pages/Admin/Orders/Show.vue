<script setup>
import { computed } from 'vue';
import { Head, Link, router, useForm, usePage } from '@inertiajs/vue3';
import FormActions from '@/Components/admin/FormActions.vue';
import ProductImage from '@/Components/ProductImage.vue';
import StatusBadge from '@/Components/orders/StatusBadge.vue';
import Timeline from '@/Components/orders/Timeline.vue';
import TotalsTable from '@/Components/orders/TotalsTable.vue';
import { bdt, cny, formatDate } from '@/lib/format';
import { ORDER_STATUSES, STATUS_INFO, orderTotals } from '@/lib/orderStatus';

const props = defineProps({ order: { type: Object, required: true } });
const page = usePage();
const s = computed(() => page.props.settings);
const o = computed(() => props.order);
const t = computed(() => orderTotals(props.order));
const totalCny = computed(() => props.order.items.reduce((a, i) => a + i.unitCny * i.quantity, 0));
const estWeight = computed(() => props.order.items.reduce((a, i) => a + (i.weightKg ?? 0) * i.quantity, 0));

const base = `/admin/orders/${props.order.id}`;
const statusForm = useForm({ status: props.order.status, note: '' });
const weightForm = useForm({ weightKg: props.order.weightKg ?? '', ratePerKg: props.order.shipRatePerKg, chinaLocalFee: props.order.chinaLocalFee });
const cashForm = useForm({ amount: t.value.due || '', note: '' });
const opts = { preserveScroll: true };

const saveStatus = () => statusForm.post(`${base}/status`, { ...opts, onSuccess: () => statusForm.reset('note') });
const saveWeight = () => weightForm.post(`${base}/weight`, opts);
function saveCash() {
    if (!window.confirm('Record this cash payment?')) return;
    cashForm.post(`${base}/cash`, { ...opts, onSuccess: () => cashForm.reset('note') });
}
const review = (id, approve) => router.post(`/admin/payments/${id}/review`, { approve }, opts);

const input = 'mt-1 w-full rounded-md border border-line px-3 py-2 text-sm';
</script>

<template>
    <Head :title="`Order #${o.orderNo}`" />
    <div class="space-y-4">
        <div class="flex flex-wrap items-center gap-3">
            <Link href="/admin/orders" class="text-sm text-muted">← Orders</Link>
            <h1 class="text-2xl font-bold">#{{ o.orderNo }}</h1>
            <StatusBadge :status="o.status" />
            <span class="text-sm text-muted">{{ formatDate(o.createdAt) }}</span>
            <Link :href="`${base}/sheet`" class="ml-auto rounded-md bg-ink px-3 py-2 text-sm font-semibold text-white">📄 China order sheet</Link>
        </div>

        <section class="rounded-xl bg-white p-4 ring-1 ring-line">
            <Timeline :status="o.status" :events="o.events" />
        </section>

        <div class="grid gap-4 xl:grid-cols-[1fr_380px]">
            <div class="space-y-4">
                <section class="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
                    <div class="flex items-center justify-between border-b border-line p-4">
                        <h2 class="font-semibold">Items ({{ o.items.length }})</h2>
                        <p class="text-sm text-muted">Supplier total {{ cny(totalCny) }} · est. {{ estWeight.toFixed(2) }} kg</p>
                    </div>
                    <table class="w-full min-w-[640px] text-sm">
                        <tbody class="divide-y divide-line">
                            <tr v-for="it in o.items" :key="it.id">
                                <td class="w-16 p-3">
                                    <div class="relative h-14 w-14 overflow-hidden rounded bg-gray-100">
                                        <ProductImage :src="it.image" alt="" :size="100" class="absolute inset-0 h-full w-full object-cover" />
                                    </div>
                                </td>
                                <td class="p-3">
                                    <a :href="it.sourceUrl" target="_blank" rel="noopener noreferrer" class="line-clamp-2 hover:text-brand">{{ it.title }}</a>
                                    <p class="text-xs text-muted">{{ it.skuLabel || '—' }} · 1688 #{{ it.productId }}{{ it.vendorName ? ` · ${it.vendorName}` : '' }}</p>
                                </td>
                                <td class="p-3 text-right whitespace-nowrap">× {{ it.quantity }}</td>
                                <td class="p-3 text-right whitespace-nowrap text-muted">{{ cny(it.unitCny) }}</td>
                                <td class="p-3 text-right font-medium whitespace-nowrap">{{ bdt(it.lineBdt) }}</td>
                            </tr>
                        </tbody>
                    </table>
                </section>

                <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                    <h2 class="mb-3 font-semibold">Payments</h2>
                    <p v-if="!o.payments.length" class="text-sm text-muted">No payments yet.</p>
                    <ul class="divide-y divide-line text-sm">
                        <li v-for="p in o.payments" :key="p.id" class="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                            <b>{{ bdt(p.amount) }}</b>
                            <span>{{ p.method }} · {{ p.purpose.toLowerCase() }}</span>
                            <span class="font-mono text-xs">{{ p.trxId }}</span>
                            <span v-if="p.senderNumber" class="text-muted">from {{ p.senderNumber }}</span>
                            <span class="text-xs text-muted">{{ formatDate(p.createdAt) }}</span>
                            <span v-if="p.status === 'PENDING'" class="ml-auto flex gap-2">
                                <button class="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white" @click="review(p.id, true)">✓ Verify</button>
                                <button class="rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-red-600 ring-1 ring-red-200" @click="review(p.id, false)">✗ Reject</button>
                            </span>
                            <span v-else class="ml-auto text-xs font-semibold" :class="p.status === 'VERIFIED' ? 'text-emerald-700' : 'text-red-600'">{{ p.status }}</span>
                        </li>
                    </ul>
                </section>
            </div>

            <div class="space-y-4">
                <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                    <h2 class="mb-2 font-semibold">Money</h2>
                    <TotalsTable :order="o" />
                    <p v-if="t.advanceDue > 0" class="mt-2 text-xs text-amber-700">Advance still due: {{ bdt(t.advanceDue) }}</p>
                </section>

                <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                    <h2 class="mb-3 font-semibold">Update status</h2>
                    <form class="space-y-3" @submit.prevent="saveStatus">
                        <select v-model="statusForm.status" :class="input">
                            <option v-for="st in ORDER_STATUSES" :key="st" :value="st">{{ STATUS_INFO[st].label }}</option>
                        </select>
                        <input v-model="statusForm.note" placeholder="Note for the customer (optional)" :class="input" />
                        <FormActions :form="statusForm" label="Update status" />
                    </form>
                </section>

                <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                    <h2 class="mb-1 font-semibold">Weight & shipping charge</h2>
                    <p class="mb-3 text-xs text-muted">
                        Enter the real weight from the China warehouse. Special rate: air ৳{{ s.airRateSpecialPerKg }} · sea ৳{{ s.seaRateSpecialPerKg }}
                    </p>
                    <form class="space-y-3" @submit.prevent="saveWeight">
                        <div class="grid grid-cols-3 gap-2">
                            <label class="text-xs">Weight (kg)<input v-model="weightForm.weightKg" type="number" step="0.01" min="0" required :class="input" /></label>
                            <label class="text-xs">৳ per kg<input v-model="weightForm.ratePerKg" type="number" min="0" required :class="input" /></label>
                            <label class="text-xs">China local ৳<input v-model="weightForm.chinaLocalFee" type="number" min="0" :class="input" /></label>
                        </div>
                        <FormActions :form="weightForm" label="Save weight" />
                    </form>
                </section>

                <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                    <h2 class="mb-3 font-semibold">Record cash payment</h2>
                    <form class="space-y-3" @submit.prevent="saveCash">
                        <div class="grid grid-cols-2 gap-2">
                            <input v-model="cashForm.amount" type="number" min="1" placeholder="Amount ৳" required :class="input" />
                            <input v-model="cashForm.note" placeholder="Note" :class="input" />
                        </div>
                        <FormActions :form="cashForm" label="Add payment" />
                    </form>
                </section>

                <section class="rounded-xl bg-white p-4 text-sm ring-1 ring-line">
                    <h2 class="mb-2 font-semibold">Customer</h2>
                    <p>{{ o.customerName }} · <a :href="`tel:${o.phone}`" class="text-brand">{{ o.phone }}</a></p>
                    <p class="text-muted">{{ o.address }}, {{ o.district }}</p>
                    <p v-if="o.note" class="mt-1 rounded bg-amber-50 p-2 text-amber-900">“{{ o.note }}”</p>
                    <p class="mt-2 text-xs text-muted">
                        Account: {{ o.user?.name }} ({{ o.user?.phone }}) · {{ o.shippingMethod === 'AIR' ? '✈️ Air' : '🚢 Sea' }} · rate snapshot ¥1 = ৳{{ o.cnyRate }},
                        markup {{ o.markupPercent }}%
                    </p>
                </section>
            </div>
        </div>
    </div>
</template>
