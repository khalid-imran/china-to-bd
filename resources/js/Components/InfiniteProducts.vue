<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import ProductCard from './ProductCard.vue';
import { getJson } from '@/lib/http';

/**
 * Product grid that loads the next page when the visitor scrolls near the bottom.
 * Later pages come from /products/more, which reads MySQL or fetches + saves from the API once
 * (so the next visitor gets it from the database).
 */
const props = defineProps({
    initial: { type: Array, required: true },
    hasMore: { type: Boolean, default: false },
    source: { type: Object, required: true }, // { q } or { cat }
});

const items = ref([...props.initial]);
const page = ref(1);
const more = ref(props.hasMore);
const loading = ref(false);
const failed = ref(false);
const sentinel = ref(null);
let io = null;

async function loadNext() {
    if (loading.value || !more.value) return;
    loading.value = true;
    failed.value = false;
    try {
        const next = page.value + 1;
        const qs = new URLSearchParams({ ...props.source, page: String(next) });
        const res = await getJson(`/products/more?${qs}`);
        const seen = new Set(items.value.map((p) => p.id));
        items.value.push(...res.items.filter((p) => !seen.has(p.id)));
        page.value = next;
        more.value = res.hasMore;
    } catch {
        failed.value = true;
    } finally {
        loading.value = false;
    }
}

function observe() {
    io?.disconnect();
    if (!sentinel.value || !more.value || failed.value) return;
    io = new IntersectionObserver((entries) => entries[0].isIntersecting && loadNext(), { rootMargin: '800px 0px' });
    io.observe(sentinel.value);
}

onMounted(observe);
onBeforeUnmount(() => io?.disconnect());
// Re-observe after each page: if the sentinel is still on screen, load again.
watch([more, failed, () => items.value.length], observe, { flush: 'post' });
</script>

<template>
    <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
        <ProductCard v-for="(p, i) in items" :key="p.id" :product="p" :priority="i < 5" />
    </div>
    <div ref="sentinel" class="flex justify-center py-8 text-sm text-muted">
        <span v-if="loading" class="flex items-center gap-2">
            <span class="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" /> Loading more products…
        </span>
        <button v-else-if="failed" type="button" class="rounded-md bg-white px-4 py-2 ring-1 ring-line hover:ring-brand" @click="loadNext">
            Couldn't load more — try again
        </button>
        <button v-else-if="more" type="button" class="rounded-md bg-white px-4 py-2 ring-1 ring-line hover:ring-brand" @click="loadNext">
            Load more
        </button>
        <span v-else-if="items.length">You've seen all {{ items.length }} products</span>
    </div>
</template>
