<script setup>
import { Deferred, Head } from '@inertiajs/vue3';
import GridSkeleton from '@/Components/GridSkeleton.vue';
import InfiniteProducts from '@/Components/InfiniteProducts.vue';

defineProps({
    category: { type: Object, required: true },
    result: { type: Object, default: undefined }, // { total, items, hasMore } | null
});
</script>

<template>
    <Head :title="category.name" />
    <div class="px-3 py-4 md:px-5">
        <h1 class="mb-3 flex items-center gap-2 text-xl font-bold">
            <span aria-hidden="true">{{ category.icon }}</span>
            {{ category.name }}
            <span v-if="result" class="text-sm font-normal text-muted">({{ result.total.toLocaleString() }} products)</span>
        </h1>
        <Deferred data="result">
            <template #fallback>
                <GridSkeleton :count="20" />
            </template>
            <InfiniteProducts
                v-if="result && result.items.length"
                :key="category.slug"
                :initial="result.items"
                :has-more="result.hasMore"
                :source="{ cat: category.slug }"
            />
            <p v-else class="rounded-lg bg-white p-6 text-center text-muted ring-1 ring-line">
                Products could not be loaded right now. Please try again in a minute.
            </p>
        </Deferred>
    </div>
</template>
