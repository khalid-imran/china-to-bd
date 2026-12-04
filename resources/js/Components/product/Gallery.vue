<script setup>
import { computed, ref } from 'vue';
import ProductImage from '@/Components/ProductImage.vue';

const props = defineProps({
    images: { type: Array, default: () => [] },
    title: { type: String, default: '' },
});
const active = ref(0);
const list = computed(() => (props.images.length ? props.images.slice(0, 10) : ['/placeholder.svg']));
</script>

<template>
    <div class="flex flex-col-reverse gap-2 md:flex-row">
        <div class="flex gap-2 overflow-x-auto scrollbar-none md:max-h-[460px] md:flex-col md:overflow-y-auto">
            <button
                v-for="(src, i) in list"
                :key="src + i"
                type="button"
                class="relative h-16 w-16 shrink-0 overflow-hidden rounded-md bg-gray-100 ring-2"
                :class="i === active ? 'ring-brand' : 'ring-transparent'"
                :aria-label="`Image ${i + 1}`"
                @click="active = i"
                @mouseenter="active = i"
            >
                <ProductImage :src="src" alt="" :size="100" class="absolute inset-0 h-full w-full object-cover" />
            </button>
        </div>
        <div class="relative aspect-square w-full overflow-hidden rounded-lg bg-gray-100">
            <ProductImage :src="list[active]" :alt="title" :size="800" eager class="absolute inset-0 h-full w-full object-contain" />
        </div>
    </div>
</template>
