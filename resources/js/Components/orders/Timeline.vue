<script setup>
import { computed } from 'vue';
import { formatDate } from '@/lib/format';
import { STATUS_FLOW, STATUS_INFO, flowIndex } from '@/lib/orderStatus';

const props = defineProps({
    status: { type: String, required: true },
    events: { type: Array, default: () => [] },
});
const current = computed(() => flowIndex(props.status));
const off = computed(() => props.status === 'CANCELLED' || props.status === 'PROBLEM');
const newestFirst = computed(() => [...props.events].reverse());
</script>

<template>
    <div>
        <ol class="flex overflow-x-auto pb-2 scrollbar-none">
            <li v-for="(s, i) in STATUS_FLOW" :key="s" class="flex min-w-[92px] flex-1 flex-col items-center text-center">
                <div class="flex w-full items-center">
                    <span class="h-0.5 flex-1" :class="i === 0 ? 'opacity-0' : !off && i <= current ? 'bg-brand' : 'bg-line'" />
                    <span
                        class="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold"
                        :class="!off && i <= current ? 'bg-brand text-white' : 'bg-gray-200 text-muted'"
                    >
                        {{ !off && i <= current ? '✓' : i + 1 }}
                    </span>
                    <span class="h-0.5 flex-1" :class="i === STATUS_FLOW.length - 1 ? 'opacity-0' : !off && i < current ? 'bg-brand' : 'bg-line'" />
                </div>
                <span class="mt-1 px-1 text-[11px] leading-tight" :class="!off && i <= current ? 'text-ink' : 'text-muted'">{{ STATUS_INFO[s].label }}</span>
            </li>
        </ol>
        <ul v-if="events.length" class="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
            <li v-for="e in newestFirst" :key="e.id" class="flex gap-2">
                <span class="w-36 shrink-0 text-xs text-muted">{{ formatDate(e.createdAt) }}</span>
                <span>
                    <b class="font-medium">{{ STATUS_INFO[e.status]?.label ?? e.status }}</b>
                    <span v-if="e.note" class="text-muted"> — {{ e.note }}</span>
                </span>
            </li>
        </ul>
    </div>
</template>
