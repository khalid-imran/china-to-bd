<script setup>
import { Deferred, Head } from '@inertiajs/vue3';
import GridSkeleton from '@/Components/GridSkeleton.vue';
import InfiniteProducts from '@/Components/InfiniteProducts.vue';
import Pagination from '@/Components/Pagination.vue';
import ProductGrid from '@/Components/ProductGrid.vue';

const props = defineProps({
    q: { type: String, default: '' },
    img: { type: String, default: '' },
    page: { type: Number, default: 1 },
    pageSize: { type: Number, default: 40 },
    result: { type: [Object, Boolean], default: undefined }, // { total, items, hasMore } | false (failed) | null
});

const pageHref = (p) => (props.img ? `/search?img=${props.img}&page=${p}` : `/search?q=${encodeURIComponent(props.q)}&page=${p}`);
</script>

<template>
    <Head :title="q ? `Search: ${q}` : 'Search'">
        <meta name="robots" content="noindex" />
    </Head>
    <p v-if="!q && !img" class="p-6 text-center text-muted">Type a product name, paste a 1688 link, or search by image.</p>
    <div v-else class="px-3 py-4 md:px-5">
        <div class="mb-3 flex items-center gap-3">
            <img v-if="img" :src="`/uploads/${img}`" alt="Your image" class="h-14 w-14 rounded object-cover ring-1 ring-line" />
            <h1 class="text-lg font-bold">
                <template v-if="img">Similar products</template>
                <template v-else>Results for “{{ q }}”</template>
                <span v-if="result" class="ml-2 text-sm font-normal text-muted">{{ result.total.toLocaleString() }} found</span>
            </h1>
        </div>
        <Deferred data="result">
            <template #fallback>
                <GridSkeleton :count="20" />
            </template>
            <p v-if="!result" class="rounded-lg bg-white p-6 text-center text-muted ring-1 ring-line">Search is unavailable right now. Please try again.</p>
            <p v-else-if="!result.items.length" class="rounded-lg bg-white p-6 text-center text-muted ring-1 ring-line">No products found. Try different words.</p>
            <template v-else-if="img">
                <ProductGrid :items="result.items" :priority-count="5" />
                <Pagination :page="page" :total="result.total" :page-size="pageSize" :make-href="pageHref" />
            </template>
            <InfiniteProducts v-else :key="q" :initial="result.items" :has-more="result.hasMore" :source="{ q }" />
        </Deferred>
    </div>
</template>
