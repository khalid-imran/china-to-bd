<script setup>
import { computed } from 'vue';
import { Link, usePage } from '@inertiajs/vue3';
import ProductImage from './ProductImage.vue';
import { bdt, compactNumber } from '@/lib/format';
import { saleBdt } from '@/lib/pricing';

const props = defineProps({
    product: { type: Object, required: true },
    priority: { type: Boolean, default: false },
});
const page = usePage();
const price = computed(() => bdt(saleBdt(props.product.priceCny, page.props.settings, props.product)));
</script>

<template>
    <Link
        :href="`/product/${product.id}`"
        class="group flex flex-col overflow-hidden rounded-lg bg-white ring-1 ring-line transition hover:shadow-md hover:ring-brand/40"
    >
        <div class="relative aspect-square overflow-hidden bg-gray-100">
            <ProductImage
                :src="product.mainImage"
                :alt="product.title"
                :size="400"
                :eager="priority"
                class="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
            />
        </div>
        <div class="flex flex-1 flex-col gap-1 p-2.5">
            <p class="text-base font-bold text-brand">{{ price }}</p>
            <h3 class="line-clamp-2 text-[13px] leading-snug text-ink">{{ product.title }}</h3>
            <p v-if="product.sold > 0" class="mt-auto pt-1 text-[11px] font-medium uppercase tracking-wide text-muted">
                {{ compactNumber(product.sold) }} sold
            </p>
        </div>
    </Link>
</template>
