<script setup>
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';

const props = defineProps({ status: { type: Number, default: 500 } });
const info = computed(
    () =>
        ({
            404: ['🔍', 'Page not found', 'The page you are looking for does not exist or was removed.'],
            403: ['🔒', 'Not allowed', 'You do not have access to this page.'],
            419: ['⏱️', 'Page expired', 'Please refresh the page and try again.'],
            503: ['🛠️', 'Back soon', 'We are doing some maintenance. Please check back in a few minutes.'],
        })[props.status] ?? ['⚠️', 'Something went wrong', 'Please try again in a moment.'],
);
</script>

<template>
    <Head :title="info[1]" />
    <div class="mx-auto max-w-md px-3 py-16 text-center">
        <p class="text-5xl">{{ info[0] }}</p>
        <h1 class="mt-3 text-xl font-bold">{{ info[1] }}</h1>
        <p class="mt-1 text-muted">{{ info[2] }}</p>
        <Link href="/" class="mt-5 inline-block rounded-md bg-brand px-5 py-2 text-sm font-semibold text-white">Back to shop</Link>
    </div>
</template>
