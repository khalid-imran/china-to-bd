<script setup>
import { Link, usePage } from '@inertiajs/vue3';

const page = usePage();
</script>

<template>
    <!-- Horizontal category chips on mobile (the sidebar is desktop-only). -->
    <nav aria-label="Categories" class="flex gap-2 overflow-x-auto px-3 py-2 scrollbar-none lg:hidden">
        <Link
            v-for="c in page.props.categories"
            :key="c.id"
            :href="`/category/${c.slug}`"
            class="flex shrink-0 items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-ink ring-1 ring-line"
        >
            <span aria-hidden="true">{{ c.icon }}</span>
            {{ c.name }}
        </Link>
    </nav>
</template>
