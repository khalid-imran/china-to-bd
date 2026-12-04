<script setup>
import { computed } from 'vue';
import { Link, usePage } from '@inertiajs/vue3';
import SearchBar from '@/Components/SearchBar.vue';
import FlashToast from '@/Components/FlashToast.vue';
import { useCart } from '@/lib/cart';
import { waLink } from '@/lib/format';

// Persistent layout: stays mounted between page visits (search box, cart badge keep their state).
const page = usePage();
const s = computed(() => page.props.settings);
const user = computed(() => page.props.auth.user);
const cart = useCart();
const year = new Date().getFullYear();
</script>

<template>
    <!-- Thin info strip (desktop only) -->
    <div class="hidden bg-ink text-[12px] text-white/80 md:block">
        <div class="flex items-center gap-5 px-5 py-1.5">
            <span>China → Bangladesh · Wholesale from 1688 · ✈️ Air 7–14 days · 🚢 Sea 30–45 days</span>
            <span class="ml-auto flex items-center gap-4">
                <a v-if="s.phone" :href="`tel:${s.phone}`" class="hover:text-white">📞 {{ s.phone }}</a>
                <a v-if="s.whatsapp" :href="waLink(s.whatsapp)" target="_blank" rel="noopener noreferrer" class="hover:text-white">💬 WhatsApp</a>
                <Link href="/how-to-order" class="hover:text-white">How to order</Link>
                <Link href="/account/orders" class="hover:text-white">Track order</Link>
            </span>
        </div>
    </div>

    <header class="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div class="flex flex-wrap items-center gap-x-6 gap-y-2 px-3 py-2.5 md:flex-nowrap md:px-5">
            <Link href="/" class="flex shrink-0 items-center gap-2" :aria-label="`${s.siteName} home`">
                <span class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-lg font-black text-white">{{ s.siteName.charAt(0) }}</span>
                <span class="leading-tight">
                    <span class="block text-lg font-extrabold tracking-tight text-ink">{{ s.siteName }}</span>
                    <span class="hidden text-[11px] text-muted sm:block">{{ s.tagline }}</span>
                </span>
            </Link>

            <div class="order-last w-full md:order-none md:mx-auto md:max-w-3xl">
                <SearchBar />
            </div>

            <nav class="ml-auto flex shrink-0 items-center gap-1 text-ink md:ml-0">
                <Link href="/cart" class="relative flex items-center gap-1.5 rounded-md px-2 py-1.5 hover:bg-gray-100" aria-label="Cart">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" stroke-linecap="round" stroke-linejoin="round" />
                        <circle cx="10" cy="20" r="1.3" />
                        <circle cx="17" cy="20" r="1.3" />
                    </svg>
                    <span class="hidden text-sm font-medium sm:inline">Cart</span>
                    <span
                        v-if="cart.state.ready && cart.count.value > 0"
                        class="absolute -top-0.5 left-5 min-w-5 rounded-full bg-brand px-1.5 text-center text-[11px] leading-5 font-bold text-white"
                    >
                        {{ cart.count.value > 99 ? '99+' : cart.count.value }}
                    </span>
                </Link>
                <Link
                    :href="user ? (user.role === 'ADMIN' ? '/admin' : '/account/orders') : '/login'"
                    class="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-gray-100"
                >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" stroke-linecap="round" />
                    </svg>
                    <span class="max-w-24 truncate">{{ user ? (user.role === 'ADMIN' ? 'Admin' : user.name.split(' ')[0]) : 'Sign in' }}</span>
                </Link>
            </nav>
        </div>
    </header>

    <!-- Category bar pinned to the left edge; content fills the rest (capped for very wide screens). -->
    <div class="flex">
        <aside class="sticky top-[61px] hidden h-[calc(100vh-61px)] w-[92px] shrink-0 overflow-y-auto border-r border-line bg-white scrollbar-none lg:block">
            <nav aria-label="Categories" class="py-2">
                <Link
                    v-for="c in page.props.categories"
                    :key="c.id"
                    :href="`/category/${c.slug}`"
                    class="flex flex-col items-center gap-1 border-l-2 border-transparent px-1.5 py-2.5 text-center text-[11px] leading-tight text-ink transition hover:border-brand hover:bg-brand-soft hover:text-brand"
                    :class="{ 'border-brand! bg-brand-soft text-brand': page.url.startsWith(`/category/${c.slug}`) }"
                >
                    <span class="text-2xl" aria-hidden="true">{{ c.icon || '🛍️' }}</span>
                    {{ c.name }}
                </Link>
            </nav>
        </aside>
        <main class="min-w-0 flex-1">
            <div class="mx-auto max-w-[1600px]">
                <slot />
            </div>
        </main>
    </div>

    <footer class="mt-10 border-t border-line bg-white">
        <div class="mx-auto grid max-w-[1600px] gap-8 px-5 py-8 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
                <p class="text-lg font-extrabold">{{ s.siteName }}</p>
                <p class="mt-1 text-muted">{{ s.tagline }}</p>
            </div>
            <div>
                <p class="mb-2 font-semibold">Contact</p>
                <ul class="space-y-1 text-muted">
                    <li v-if="s.addressBd">📍 Bangladesh: {{ s.addressBd }}</li>
                    <li v-if="s.addressCn">🏭 China: {{ s.addressCn }}</li>
                    <li v-if="s.phone">📞 {{ s.phone }}</li>
                    <li v-if="s.email">✉️ {{ s.email }}</li>
                </ul>
            </div>
            <div>
                <p class="mb-2 font-semibold">Customer</p>
                <ul class="space-y-1 text-muted">
                    <li><Link href="/account/orders" class="hover:text-brand">My orders</Link></li>
                    <li><Link href="/cart" class="hover:text-brand">Cart</Link></li>
                    <li><Link href="/how-to-order" class="hover:text-brand">How to order</Link></li>
                </ul>
            </div>
            <div>
                <p class="mb-2 font-semibold">Shipping</p>
                <p class="text-muted">
                    By air: ৳{{ s.airRatePerKg }} / ৳{{ s.airRateSpecialPerKg }} per kg<br />
                    By sea: ৳{{ s.seaRatePerKg }} / ৳{{ s.seaRateSpecialPerKg }} per kg (min {{ s.seaMinKg }} kg)
                </p>
            </div>
        </div>
        <p class="border-t border-line py-4 text-center text-xs text-muted">© {{ year }} {{ s.siteName }}. All rights reserved.</p>
        <a
            v-if="s.whatsapp"
            :href="waLink(s.whatsapp)"
            target="_blank"
            rel="noopener noreferrer"
            class="no-print fixed right-4 bottom-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[#25d366] text-2xl text-white shadow-lg"
            aria-label="Chat on WhatsApp"
            >💬</a
        >
    </footer>
    <FlashToast />
</template>
