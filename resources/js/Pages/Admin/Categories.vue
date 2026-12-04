<script setup>
import { Head, router } from '@inertiajs/vue3';
import CategoryFields from '@/Components/admin/CategoryFields.vue';

defineProps({ categories: { type: Array, required: true } });
const refresh = (id) => router.post(`/admin/categories/${id}/refresh`, {}, { preserveScroll: true });
</script>

<template>
    <Head title="Categories" />
    <div class="max-w-5xl space-y-4">
        <div>
            <h1 class="text-2xl font-bold">Categories</h1>
            <p class="text-sm text-muted">
                Each category is filled by searching the API with its <b>keyword</b> (English works best). Products refresh automatically every night
                (<code class="rounded bg-gray-100 px-1">php artisan products:sync</code>), or press “Refresh now” (1 API call).
            </p>
        </div>

        <section class="rounded-xl bg-white p-4 ring-1 ring-line">
            <h2 class="mb-3 font-semibold">Add category</h2>
            <CategoryFields />
        </section>

        <ul class="space-y-2">
            <li v-for="c in categories" :key="`${c.id}-${c.slug}`" class="rounded-xl bg-white p-4 ring-1 ring-line">
                <div class="mb-2 flex items-center gap-3 text-sm">
                    <a :href="`/category/${c.slug}`" target="_blank" class="font-semibold hover:text-brand">{{ c.icon }} {{ c.name }} ↗</a>
                    <span v-if="!c.isActive" class="rounded bg-gray-200 px-2 text-xs">hidden</span>
                    <button class="ml-auto rounded-md px-3 py-1.5 text-xs ring-1 ring-line hover:ring-brand" @click="refresh(c.id)">⟳ Refresh now</button>
                </div>
                <CategoryFields :category="c" />
            </li>
        </ul>
    </div>
</template>
