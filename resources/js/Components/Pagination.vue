<script setup>
import { computed } from 'vue';
import { Link } from '@inertiajs/vue3';

const props = defineProps({
    page: { type: Number, required: true },
    total: { type: Number, required: true },
    pageSize: { type: Number, required: true },
    makeHref: { type: Function, required: true },
});

const last = computed(() => Math.min(50, Math.max(1, Math.ceil(props.total / props.pageSize))));
const pages = computed(() =>
    [...new Set([1, props.page - 2, props.page - 1, props.page, props.page + 1, props.page + 2, last.value])]
        .filter((p) => p >= 1 && p <= last.value)
        .sort((a, b) => a - b),
);
const btn = 'min-w-9 rounded-md px-3 py-2 text-sm ring-1 ring-line bg-white hover:ring-brand';
</script>

<template>
    <nav v-if="last > 1" class="mt-6 flex flex-wrap items-center justify-center gap-1.5" aria-label="Pagination">
        <Link v-if="page > 1" :class="btn" :href="makeHref(page - 1)">‹ Prev</Link>
        <template v-for="(p, i) in pages" :key="p">
            <span v-if="i > 0 && p - pages[i - 1] > 1" class="px-1 text-muted">…</span>
            <span v-if="p === page" :class="[btn, 'bg-brand text-white ring-brand']" aria-current="page">{{ p }}</span>
            <Link v-else :class="btn" :href="makeHref(p)">{{ p }}</Link>
        </template>
        <Link v-if="page < last" :class="btn" :href="makeHref(page + 1)">Next ›</Link>
    </nav>
</template>
