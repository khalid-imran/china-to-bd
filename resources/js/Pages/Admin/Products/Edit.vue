<script setup>
import { computed } from 'vue';
import { Head, Link, router, useForm, usePage } from '@inertiajs/vue3';
import FormActions from '@/Components/admin/FormActions.vue';
import ProductImage from '@/Components/ProductImage.vue';
import { bdt, cny, formatDate } from '@/lib/format';
import { saleBdt, toBdt } from '@/lib/pricing';

const props = defineProps({
    product: { type: Object, required: true },
    offline: { type: String, default: null },
});
const page = usePage();
const s = computed(() => page.props.settings);
const p = computed(() => props.product);

const sellCny = computed(() => p.value.heldPriceCny ?? p.value.priceCny); // held = old approved price while a change is reviewed
const autoPrice = computed(() => toBdt(sellCny.value, s.value));
const current = computed(() => saleBdt(sellCny.value, s.value, p.value));

const form = useForm({
    customTitle: props.product.customTitle ?? '',
    fixedPriceBdt: props.product.fixedPriceBdt ?? '',
    markupPercent: props.product.markupPercent ?? '',
    weightOverrideKg: props.product.weightOverrideKg ?? '',
    isFeatured: props.product.isFeatured,
    isHidden: props.product.isHidden,
});
const refreshForm = useForm({});
const base = `/admin/products/${props.product.id}`;
const save = () => form.post(base, { preserveScroll: true });
const refresh = () => refreshForm.post(`${base}/refresh`, { preserveScroll: true });
function reset() {
    if (!window.confirm('Reset title, price and weight to automatic?')) return;
    router.post(`${base}/reset`, {}, {
        preserveScroll: true,
        onSuccess: () => Object.assign(form, { customTitle: '', fixedPriceBdt: '', markupPercent: '', weightOverrideKg: '' }),
    });
}

const facts = computed(() => {
    const d = p.value;
    return [
        ['1688 price', cny(d.priceCny)],
        ['Sold on 1688', d.sold.toLocaleString()],
        ['Weight (API)', d.weightKg ? `${d.weightKg} kg` : '—'],
        ['Variants', d.hasDetail ? `${d.skuCount} SKUs · ${d.propNames.join(', ') || 'none'}` : 'search data only'],
        ['Price tiers', d.priceTiers.length ? d.priceTiers.map((t) => `${t.minQty}+ ${cny(t.priceCny)}`).join(' · ') : '—'],
        ['Supplier', d.vendorName || '—'],
        ['Details updated', d.detailFetchedAt ? formatDate(d.detailFetchedAt) : 'never'],
    ];
});
const input = 'mt-1 w-full rounded-md border border-line px-3 py-2 text-sm';
</script>

<template>
    <Head :title="`Edit #${p.id}`" />
    <div class="max-w-5xl space-y-4">
        <div class="flex flex-wrap items-center gap-3">
            <Link href="/admin/products" class="text-sm text-muted">← Products</Link>
            <h1 class="text-xl font-bold">Edit product</h1>
            <span class="text-sm text-muted">#{{ p.id }}</span>
            <span class="ml-auto flex gap-2">
                <a :href="`/product/${p.id}`" target="_blank" class="rounded-md px-3 py-2 text-sm ring-1 ring-line hover:ring-brand">View in store ↗</a>
                <a :href="p.sourceUrl" target="_blank" rel="noopener noreferrer" class="rounded-md px-3 py-2 text-sm ring-1 ring-line hover:ring-brand">Open on 1688 ↗</a>
            </span>
        </div>

        <div class="grid gap-4 lg:grid-cols-[300px_1fr]">
            <!-- what the API gave us -->
            <section class="h-fit space-y-3 rounded-xl bg-white p-4 text-sm ring-1 ring-line">
                <div class="relative aspect-square overflow-hidden rounded-lg bg-gray-100">
                    <ProductImage :src="p.mainImage" alt="" :size="400" class="absolute inset-0 h-full w-full object-contain" />
                </div>
                <p class="font-medium">{{ p.apiTitle }}</p>
                <p v-if="p.titleOriginal" class="text-xs text-muted">{{ p.titleOriginal }}</p>
                <dl class="divide-y divide-line">
                    <div v-for="[k, v] in facts" :key="k" class="flex justify-between gap-3 py-1.5">
                        <dt class="shrink-0 text-muted">{{ k }}</dt>
                        <dd class="text-right">{{ v }}</dd>
                    </div>
                </dl>
                <form class="space-y-2" @submit.prevent="refresh">
                    <p v-if="offline" class="rounded bg-amber-50 p-2 text-xs text-amber-900">API is offline: {{ offline }}. Saved data is used.</p>
                    <FormActions :form="refreshForm" label="⟳ Refresh from 1688 (1 API call)" />
                </form>
            </section>

            <!-- admin overrides -->
            <section class="rounded-xl bg-white p-4 ring-1 ring-line">
                <div class="mb-4 flex flex-wrap items-center gap-3 rounded-lg bg-brand-soft p-3">
                    <div>
                        <p class="text-xs text-muted">Customers pay (1 pc)</p>
                        <p class="text-2xl font-extrabold text-brand">{{ bdt(current) }}</p>
                    </div>
                    <p class="text-xs text-muted">Automatic price: {{ bdt(autoPrice) }} = {{ cny(sellCny) }} × ৳{{ s.cnyRate }} + {{ s.markupPercent }}% store markup</p>
                </div>
                <p v-if="p.heldPriceCny != null" class="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                    1688 price changed to <b>{{ cny(p.priceCny) }}</b>; customers still pay based on <b>{{ cny(p.heldPriceCny) }}</b>
                    {{ p.priceChangePending ? ' until you decide. ' : ' (you chose to keep the old price). ' }}
                    <Link href="/admin/price-changes" class="font-semibold underline">Review price changes</Link>
                </p>

                <form class="space-y-4" @submit.prevent="save">
                    <label class="block text-sm">
                        Title shown to customers
                        <input v-model="form.customTitle" :placeholder="p.apiTitle" :class="input" />
                        <span class="text-xs text-muted">Leave empty to use the 1688 title.</span>
                    </label>
                    <div class="grid gap-3 sm:grid-cols-3">
                        <label class="text-sm">
                            Fixed price ৳ (per pc)
                            <input v-model="form.fixedPriceBdt" type="number" min="1" :placeholder="String(autoPrice)" :class="input" />
                            <span class="text-xs text-muted">Same price for every variant. Empty = automatic.</span>
                        </label>
                        <label class="text-sm">
                            Markup % for this product
                            <input v-model="form.markupPercent" type="number" step="0.01" min="0" :placeholder="String(s.markupPercent)" :class="input" />
                            <span class="text-xs text-muted">Empty = store markup ({{ s.markupPercent }}%).</span>
                        </label>
                        <label class="text-sm">
                            Weight kg (per pc)
                            <input v-model="form.weightOverrideKg" type="number" step="0.001" min="0" :placeholder="p.weightKg ? String(p.weightKg) : ''" :class="input" />
                            <span class="text-xs text-muted">Used for the shipping estimate.</span>
                        </label>
                    </div>
                    <div class="flex flex-wrap gap-6 text-sm">
                        <label class="flex items-center gap-2"><input v-model="form.isFeatured" type="checkbox" /> ⭐ Show in “Featured” on the home page</label>
                        <label class="flex items-center gap-2"><input v-model="form.isHidden" type="checkbox" /> 🚫 Hide from the store</label>
                    </div>
                    <p class="text-xs text-muted">Your changes are kept when the product is refreshed from 1688.</p>
                    <FormActions :form="form" label="Save changes" />
                </form>

                <div class="mt-4 border-t border-line pt-4">
                    <button class="text-sm text-red-600 hover:underline" @click="reset">Reset title, price and weight to automatic</button>
                </div>
            </section>
        </div>
    </div>
</template>
