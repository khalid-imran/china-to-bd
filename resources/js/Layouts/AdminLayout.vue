<script setup>
import { computed } from 'vue';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import FlashToast from '@/Components/FlashToast.vue';

const page = usePage();
const s = computed(() => page.props.settings);
const NAV = [
    ['/admin', '📊', 'Dashboard'],
    ['/admin/orders', '📦', 'Orders'],
    ['/admin/products', '🏷️', 'Products'],
    ['/admin/price-changes', '💱', 'Price changes'],
    ['/admin/categories', '🗂️', 'Categories'],
    ['/admin/settings', '⚙️', 'Settings'],
];
const path = computed(() => page.url.split('?')[0]);
const isActive = (href) => (href === '/admin' ? path.value === '/admin' : path.value.startsWith(href));
</script>

<template>
    <Head>
        <meta name="robots" content="noindex" />
    </Head>
    <div class="flex min-h-screen">
        <aside class="no-print sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-line bg-white md:flex">
            <Link href="/admin" class="flex items-center gap-2 border-b border-line px-4 py-4">
                <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-brand font-black text-white">{{ s.siteName.charAt(0) }}</span>
                <span class="font-bold">{{ s.siteName }} Admin</span>
            </Link>
            <nav class="flex-1 space-y-0.5 p-2">
                <Link
                    v-for="[href, icon, label] in NAV"
                    :key="href"
                    :href="href"
                    class="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm hover:bg-brand-soft hover:text-brand"
                    :class="{ 'bg-brand-soft font-medium text-brand': isActive(href) }"
                >
                    <span aria-hidden="true">{{ icon }}</span>
                    {{ label }}
                    <span
                        v-if="href === '/admin/price-changes' && page.props.priceChangeCount > 0"
                        class="ml-auto rounded-full bg-brand px-2 text-xs leading-5 font-bold text-white"
                        >{{ page.props.priceChangeCount }}</span
                    >
                </Link>
                <Link href="/" class="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm hover:bg-gray-100"><span aria-hidden="true">🛍️</span>View store</Link>
            </nav>
            <div class="border-t border-line p-3 text-sm">
                <p class="truncate text-muted">{{ page.props.auth.user?.name }}</p>
                <button class="mt-1 text-red-600 hover:underline" @click="router.post('/logout')">Sign out</button>
            </div>
        </aside>
        <div class="min-w-0 flex-1">
            <nav class="no-print flex gap-1 overflow-x-auto border-b border-line bg-white p-2 md:hidden">
                <Link v-for="[href, icon, label] in NAV" :key="href" :href="href" class="shrink-0 rounded-md px-3 py-1.5 text-sm hover:bg-gray-100" :class="{ 'bg-brand-soft text-brand': isActive(href) }">
                    {{ icon }} {{ label }}
                </Link>
            </nav>
            <div class="p-4 md:p-6"><slot /></div>
        </div>
    </div>
    <FlashToast />
</template>
