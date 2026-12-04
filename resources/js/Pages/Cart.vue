<script setup>
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import ProductImage from '@/Components/ProductImage.vue';
import { useCart } from '@/lib/cart';
import { bdt } from '@/lib/format';

const cart = useCart();
const weight = computed(() => cart.state.lines.reduce((a, l) => a + (l.weightKg ?? 0) * l.qty, 0));
</script>

<template>
    <Head title="Cart">
        <meta name="robots" content="noindex" />
    </Head>
    <div class="px-3 py-4 md:px-5">
        <h1 class="mb-3 text-xl font-bold">Your cart</h1>
        <div v-if="!cart.state.ready" class="h-40 animate-pulse rounded-xl bg-white ring-1 ring-line" />
        <div v-else-if="!cart.state.lines.length" class="rounded-xl bg-white p-10 text-center ring-1 ring-line">
            <p class="text-4xl">🛒</p>
            <p class="mt-2 text-muted">Your cart is empty.</p>
            <Link href="/" class="mt-4 inline-block rounded-md bg-brand px-5 py-2 text-sm font-semibold text-white">Start shopping</Link>
        </div>
        <div v-else class="grid gap-4 lg:grid-cols-[1fr_320px]">
            <ul class="divide-y divide-line overflow-hidden rounded-xl bg-white ring-1 ring-line">
                <li v-for="l in cart.state.lines" :key="l.key" class="flex gap-3 p-3">
                    <Link :href="`/product/${l.productId}`" class="relative h-20 w-20 shrink-0 overflow-hidden rounded-md bg-gray-100">
                        <ProductImage :src="l.image" :alt="l.title" :size="220" class="absolute inset-0 h-full w-full object-cover" />
                    </Link>
                    <div class="min-w-0 flex-1">
                        <Link :href="`/product/${l.productId}`" class="line-clamp-2 text-sm hover:text-brand">{{ l.title }}</Link>
                        <p v-if="l.skuLabel" class="mt-0.5 text-xs text-muted">{{ l.skuLabel }}</p>
                        <div class="mt-2 flex flex-wrap items-center gap-3">
                            <div class="flex items-center rounded-md ring-1 ring-line">
                                <button type="button" class="h-8 w-8" aria-label="Decrease" @click="cart.setQty(l.key, l.qty - 1)">−</button>
                                <input
                                    :value="l.qty"
                                    inputmode="numeric"
                                    class="w-12 text-center text-sm tabular-nums outline-none"
                                    aria-label="Quantity"
                                    @input="cart.setQty(l.key, Number($event.target.value.replace(/\D/g, '')) || 1)"
                                />
                                <button type="button" class="h-8 w-8 text-brand" aria-label="Increase" @click="cart.setQty(l.key, l.qty + 1)">+</button>
                            </div>
                            <span class="text-sm text-muted">× {{ bdt(l.unitBdt) }}</span>
                            <span class="ml-auto font-semibold">{{ bdt(l.unitBdt * l.qty) }}</span>
                            <button type="button" class="text-xs text-red-600 hover:underline" @click="cart.remove(l.key)">Remove</button>
                        </div>
                    </div>
                </li>
            </ul>

            <aside class="h-fit space-y-3 rounded-xl bg-white p-4 ring-1 ring-line lg:sticky lg:top-20">
                <div class="flex justify-between text-sm"><span class="text-muted">Items</span><span>{{ cart.count.value }}</span></div>
                <div class="flex justify-between text-sm">
                    <span class="text-muted">Shipping</span><span>{{ cart.state.shipping === 'AIR' ? '✈️ By Air' : '🚢 By Sea' }}</span>
                </div>
                <div v-if="weight > 0" class="flex justify-between text-sm"><span class="text-muted">Est. weight</span><span>≈ {{ weight.toFixed(2) }} kg</span></div>
                <div class="flex justify-between border-t border-line pt-3 font-bold">
                    <span>Product total</span><span class="text-brand">{{ bdt(cart.subtotal.value) }}</span>
                </div>
                <p class="text-xs text-muted">Final prices are confirmed at checkout. Shipping is charged by weight when the parcel arrives.</p>
                <Link href="/checkout" class="block rounded-md bg-brand py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-dark">Checkout</Link>
            </aside>
        </div>
    </div>
</template>
