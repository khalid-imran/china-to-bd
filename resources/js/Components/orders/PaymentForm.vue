<script setup>
import { computed, ref } from 'vue';
import { useForm } from '@inertiajs/vue3';
import { bdt } from '@/lib/format';

const props = defineProps({
    orderNo: { type: String, required: true },
    amount: { type: Number, required: true },
    bkash: { type: String, default: '' },
    nagad: { type: String, default: '' },
});

const form = useForm({ method: props.bkash ? 'BKASH' : 'NAGAD', sender: '', trxId: '' });
const done = ref(false);
const error = computed(() => Object.values(form.errors)[0]);

function submit() {
    form.post(`/account/orders/${props.orderNo}/pay`, {
        preserveScroll: true,
        onSuccess: () => (done.value = true),
    });
}
const input = 'mt-1 w-full rounded-md border border-line px-3 py-2 text-sm outline-none focus:border-brand';
</script>

<template>
    <p v-if="done" class="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">✓ Payment submitted. We will verify it shortly and update your order.</p>
    <form v-else class="space-y-3" @submit.prevent="submit">
        <div class="rounded-lg bg-brand-soft p-3 text-sm">
            <p>Send <b class="text-brand">{{ bdt(amount) }}</b> with <b>Send Money</b> to:</p>
            <ul class="mt-1 space-y-0.5">
                <li v-if="bkash">bKash: <b class="tracking-wide">{{ bkash }}</b></li>
                <li v-if="nagad">Nagad: <b class="tracking-wide">{{ nagad }}</b></li>
                <li v-if="!bkash && !nagad" class="text-red-700">Payment numbers are not set yet — please contact us.</li>
            </ul>
            <p class="mt-1 text-xs text-muted">Then enter the Transaction ID (TrxID) from the SMS below.</p>
        </div>
        <div class="grid gap-3 sm:grid-cols-3">
            <label class="text-sm">
                Method
                <select v-model="form.method" :class="input">
                    <option v-if="bkash" value="BKASH">bKash</option>
                    <option v-if="nagad" value="NAGAD">Nagad</option>
                </select>
            </label>
            <label class="text-sm">
                Your number
                <input v-model="form.sender" required inputmode="tel" placeholder="01XXXXXXXXX" :class="input" />
            </label>
            <label class="text-sm">
                Transaction ID
                <input v-model="form.trxId" required placeholder="e.g. 9A7B6C5D4E" :class="[input, 'uppercase']" />
            </label>
        </div>
        <p v-if="error" class="rounded-md bg-red-50 p-2.5 text-sm text-red-700">{{ error }}</p>
        <button :disabled="form.processing" class="rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
            {{ form.processing ? 'Submitting…' : 'Submit payment' }}
        </button>
    </form>
</template>
