<script setup>
import ProductCard from './ProductCard.vue';

defineProps({
    items: { type: Array, required: true },
    priorityCount: { type: Number, default: 0 },
});
</script>

<template>
    <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6">
        <ProductCard v-for="(p, i) in items" :key="p.id" :product="p" :priority="i < priorityCount" />
    </div>
</template>
