<script setup>
defineProps({ count: { type: Number, default: 12 } });
</script>

<template>
    <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 2xl:grid-cols-6" aria-hidden="true">
        <div v-for="i in count" :key="i" class="overflow-hidden rounded-lg bg-white ring-1 ring-line">
            <div class="aspect-square animate-pulse bg-gray-200" />
            <div class="space-y-2 p-2.5">
                <div class="h-4 w-16 animate-pulse rounded bg-gray-200" />
                <div class="h-3 w-full animate-pulse rounded bg-gray-100" />
                <div class="h-3 w-2/3 animate-pulse rounded bg-gray-100" />
            </div>
        </div>
    </div>
</template>
