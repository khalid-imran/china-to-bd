<script setup>
import { ref } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import ProductImage from '@/Components/ProductImage.vue';
import { bdt, cny } from '@/lib/format';

const props = defineProps({
    products: { type: Array, required: true },
    stats: { type: Object, required: true },
    filters: { type: Array, required: true }, // [[key, label]]
    f: { type: String, default: 'all' },
    q: { type: String, default: '' },
    before: { type: String, default: '' },
    nextBefore: { type: String, default: null },
});
const search = ref(props.q);
const params = (extra = {}) => ({ ...(props.q ? { q: props.q } : {}), ...(props.f !== 'all' ? { f: props.f } : {}), ...extra });
const link = (extra = {}) => {
    const qs = new URLSearchParams(params(extra)).toString();
    return `/admin/products${qs ? `?${qs}` : ''}`;
};
const filterLink = (key) => {
    const qs = new URLSearchParams({ ...(props.q ? { q: props.q } : {}), ...(key !== 'all' ? { f: key } : {}) }).toString();
    return `/admin/products${qs ? `?${qs}` : ''}`;
};
function submit() {
    router.get('/admin/products', { ...(search.value.trim() ? { q: search.value.trim() } : {}), ...(props.f !== 'all' ? { f: props.f } : {}) });
}
const flag = (p, field, value) => router.post(`/admin/products/${p.id}/flag`, { field, value }, { preserveScroll: true, preserveState: true });
</script>

<template>
    <Head title="Products" />
    <div class="space-y-4">
        <div class="flex flex-wrap items-end gap-3">
            <div>
                <h1 class="text-2xl font-bold">Products</h1>
                <p class="text-sm text-muted">
                    {{ stats.total.toLocaleString() }} saved · {{ stats.full }} with full details · {{ stats.featured }} featured · {{ stats.hidden }} hidden
                </p>
            </div>
            <form class="ml-auto flex gap-2" @submit.prevent="submit">
                <input v-model="search" placeholder="Search title or 1688 ID" class="w-64 rounded-md border border-line px-3 py-2 text-sm" />
                <button class="rounded-md bg-ink px-3 py-2 text-sm text-white">Search</button>
            </form>
        </div>

        <div class="flex gap-1 overflow-x-auto scrollbar-none">
            <Link
                v-for="[key, label] in filters"
                :key="key"
                :href="filterLink(key)"
                class="shrink-0 rounded-full px-3 py-1.5 text-sm"
                :class="f === key ? 'bg-brand text-white' : 'bg-white ring-1 ring-line hover:ring-brand'"
            >
                {{ label }}
            </Link>
        </div>

        <div class="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
            <table class="w-full min-w-[900px] text-sm">
                <thead class="bg-gray-50 text-left text-xs text-muted uppercase">
                    <tr>
                        <th class="p-3">Product</th>
                        <th class="p-3 text-right">1688 price</th>
                        <th class="p-3 text-right">Sale price</th>
                        <th class="p-3 text-right">Sold</th>
                        <th class="p-3 text-right">Weight</th>
                        <th class="p-3">Data</th>
                        <th class="p-3 text-right">Actions</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-line">
                    <tr v-for="p in products" :key="p.id" :class="p.isHidden ? 'bg-gray-50 opacity-60' : 'hover:bg-gray-50'">
                        <td class="p-3">
                            <div class="flex items-center gap-3">
                                <div class="relative h-12 w-12 shrink-0 overflow-hidden rounded bg-gray-100">
                                    <ProductImage :src="p.mainImage" alt="" :size="100" class="absolute inset-0 h-full w-full object-cover" />
                                </div>
                                <div class="min-w-0">
                                    <Link :href="`/admin/products/${p.id}`" class="line-clamp-1 max-w-md font-medium hover:text-brand">{{ p.title }}</Link>
                                    <p class="text-xs text-muted">
                                        #{{ p.id }}
                                        <span v-if="p.isFeatured" class="ml-2 rounded bg-amber-100 px-1.5 text-amber-800">⭐ featured</span>
                                        <span v-if="p.isHidden" class="ml-2 rounded bg-gray-200 px-1.5">hidden</span>
                                        <span v-if="p.edited" class="ml-2 rounded bg-sky-100 px-1.5 text-sky-800">edited</span>
                                        <Link v-if="p.priceChangePending" href="/admin/price-changes" class="ml-2 rounded bg-red-100 px-1.5 text-red-700">price changed</Link>
                                    </p>
                                </div>
                            </div>
                        </td>
                        <td class="p-3 text-right text-muted">{{ cny(p.priceCny) }}</td>
                        <td class="p-3 text-right font-semibold">
                            {{ bdt(p.saleBdt) }}
                            <span class="block text-[11px] font-normal text-muted">{{ p.priceRule }}</span>
                        </td>
                        <td class="p-3 text-right">{{ p.sold.toLocaleString() }}</td>
                        <td class="p-3 text-right">{{ p.weightKg ? `${p.weightKg} kg` : '—' }}</td>
                        <td class="p-3 text-xs">
                            <span v-if="p.full" class="text-emerald-700">Full details</span>
                            <span v-else class="text-muted">Search only</span>
                        </td>
                        <td class="p-3">
                            <div class="flex justify-end gap-1.5">
                                <button
                                    class="rounded-md px-2 py-1 text-xs ring-1 ring-line hover:ring-brand"
                                    :title="p.isFeatured ? 'Remove from featured' : 'Feature on home page'"
                                    @click="flag(p, 'is_featured', !p.isFeatured)"
                                >
                                    {{ p.isFeatured ? '☆ Unfeature' : '⭐ Feature' }}
                                </button>
                                <button class="rounded-md px-2 py-1 text-xs ring-1 ring-line hover:ring-brand" @click="flag(p, 'is_hidden', !p.isHidden)">
                                    {{ p.isHidden ? 'Show' : 'Hide' }}
                                </button>
                                <Link :href="`/admin/products/${p.id}`" class="rounded-md bg-brand px-2.5 py-1 text-xs font-semibold text-white">Edit</Link>
                            </div>
                        </td>
                    </tr>
                    <tr v-if="!products.length">
                        <td colspan="7" class="p-8 text-center text-muted">No products here. Products are saved automatically when customers browse the store.</td>
                    </tr>
                </tbody>
            </table>
        </div>
        <div class="flex justify-between">
            <Link v-if="before" :href="link()" class="text-sm text-brand">← First page</Link>
            <span v-else />
            <Link v-if="nextBefore" :href="link({ before: nextBefore })" class="text-sm text-brand">Next page →</Link>
        </div>
    </div>
</template>
