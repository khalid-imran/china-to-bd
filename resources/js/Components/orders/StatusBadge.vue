<script setup>
import { STATUS_INFO } from '@/lib/orderStatus';

defineProps({ status: { type: String, required: true } });
</script>

<template>
    <span class="inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold" :class="STATUS_INFO[status]?.tone">{{ STATUS_INFO[status]?.label ?? status }}</span>
</template>
