<script setup>
import { ref, watch } from 'vue';
import { router, usePage } from '@inertiajs/vue3';
import { parseOfferId } from '@/lib/linkParser';
import { postJson } from '@/lib/http';

const page = usePage();
const currentQ = () => new URL(page.url, 'http://x').searchParams.get('q') ?? '';
const value = ref(currentQ());
const uploading = ref(false);
const error = ref('');
const fileInput = ref(null);

// Keep the box in sync when moving between searches with back/forward.
watch(() => page.url, () => (value.value = currentQ()));

function submit() {
    const q = value.value.trim();
    if (!q) return;
    const offerId = parseOfferId(q); // pasted 1688 link → straight to the product
    router.visit(offerId ? `/product/${offerId}` : `/search?q=${encodeURIComponent(q)}`);
}

async function onImage(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    error.value = '';
    uploading.value = true;
    try {
        const body = new FormData();
        body.append('image', file);
        const data = await postJson('/image-search', body);
        if (!data.url) throw new Error(data.error || 'Image search failed');
        router.visit(data.url);
    } catch (err) {
        error.value = err.message || 'Image search failed';
    } finally {
        uploading.value = false;
    }
}
</script>

<template>
    <form class="relative flex w-full items-center" role="search" @submit.prevent="submit">
        <input
            v-model="value"
            type="search"
            placeholder="Search products or paste a 1688 link"
            class="h-10 w-full rounded-l-md border border-r-0 border-brand bg-white pr-10 pl-3 text-sm outline-none focus:ring-2 focus:ring-brand/20"
            aria-label="Search products"
            enterkeyhint="search"
        />
        <button
            type="button"
            class="absolute right-14 flex h-8 w-8 items-center justify-center rounded text-muted hover:text-brand"
            title="Search by image"
            aria-label="Search by image"
            :disabled="uploading"
            @click="fileInput?.click()"
        >
            <span v-if="uploading" class="h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent" />
            <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M4 8h3l2-3h6l2 3h3v11H4z" stroke-linejoin="round" />
                <circle cx="12" cy="13" r="3.5" />
            </svg>
        </button>
        <input ref="fileInput" type="file" accept="image/jpeg,image/png,image/webp" class="hidden" @change="onImage" />
        <button type="submit" class="h-10 shrink-0 rounded-r-md bg-brand px-4 text-white hover:bg-brand-dark" aria-label="Search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" stroke-linecap="round" />
            </svg>
        </button>
        <p v-if="error" class="absolute top-11 left-0 rounded bg-red-50 px-2 py-1 text-xs text-red-700">{{ error }}</p>
    </form>
</template>
