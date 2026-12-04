<script setup>
import { computed, ref } from 'vue';
import { router, usePage } from '@inertiajs/vue3';
import ProductImage from '@/Components/ProductImage.vue';
import { useCart } from '@/lib/cart';
import { bdt } from '@/lib/format';
import { saleBdt, skuImage, skuLabel, unitCny } from '@/lib/pricing';

const props = defineProps({ product: { type: Object, required: true } });
const page = usePage();
const settings = computed(() => page.props.settings);
const cart = useCart();

const qty = ref({}); // row key → quantity
const added = ref(false);

// First prop (e.g. Color) is picked as a swatch; the second (e.g. Size) is listed as rows.
const primary = computed(() => props.product.props[0]);
const secondary = computed(() => props.product.props[1]);
const primaryVid = ref(primary.value?.values[0]?.vid ?? '');

const keyOf = (skuProps) => props.product.props.map((p) => `${p.pid}:${skuProps[p.pid] ?? ''}`).join('|');
const skuByKey = computed(() => {
    const m = new Map();
    for (const s of props.product.skus) m.set(keyOf(s.props || {}), s);
    return m;
});

// Rows shown in the table for the current primary selection.
const rows = computed(() => {
    const p = props.product;
    if (!p.props.length) return [{ key: '_', label: 'Quantity', sku: p.skus[0] }];
    if (!secondary.value) {
        return primary.value.values.map((v) => {
            const key = keyOf({ [primary.value.pid]: v.vid });
            return { key, label: v.name, sku: skuByKey.value.get(key) };
        });
    }
    return secondary.value.values.map((v) => {
        const key = keyOf({ [primary.value.pid]: primaryVid.value, [secondary.value.pid]: v.vid });
        return { key, label: v.name, sku: skuByKey.value.get(key) };
    });
});

const totalQty = computed(() => Object.values(qty.value).reduce((a, b) => a + b, 0));
const priceAt = (sku, n = Math.max(totalQty.value, 1)) => saleBdt(unitCny(props.product, sku, n), settings.value, props.product);

const lines = computed(() =>
    Object.entries(qty.value)
        .filter(([, n]) => n > 0)
        .map(([key, n]) => {
            const sku = key === '_' ? props.product.skus[0] : skuByKey.value.get(key);
            return { key, n, sku, unit: priceAt(sku) };
        }),
);
const productTotal = computed(() => lines.value.reduce((a, l) => a + l.unit * l.n, 0));
const estWeight = computed(() => (props.product.weightKg ?? 0) * totalQty.value);
const belowMin = computed(() => totalQty.value > 0 && totalQty.value < props.product.minOrderQty);
const payNow = computed(() => Math.ceil((productTotal.value * settings.value.advancePercent) / 100));
const air = computed(() => cart.state.shipping === 'AIR');

const countFor = (vid) =>
    Object.entries(qty.value)
        .filter(([k]) => k.includes(`${primary.value.pid}:${vid}|`))
        .reduce((a, [, n]) => a + n, 0);

const isOut = (r) => (r.sku ? r.sku.stock === 0 : props.product.skus.length > 0 && r.key !== '_');

function change(key, delta, stock) {
    added.value = false;
    const max = stock !== undefined && stock > 0 ? stock : 9999; // -1 = unknown stock
    qty.value = { ...qty.value, [key]: Math.max(0, Math.min(max, (qty.value[key] ?? 0) + delta)) };
}

function addToCart(goToCart) {
    if (!lines.value.length || belowMin.value) return;
    const p = props.product;
    cart.addLines(
        lines.value.map((l) => ({
            key: `${p.id}:${l.sku?.id ?? ''}`,
            productId: p.id,
            skuId: l.sku?.id,
            title: p.title,
            image: skuImage(p, l.sku),
            skuLabel: skuLabel(p, l.sku),
            qty: l.n,
            unitBdt: l.unit,
            weightKg: p.weightKg,
        })),
    );
    qty.value = {};
    added.value = true;
    if (goToCart) router.visit('/cart');
}

const tierActive = (t, i) => {
    const tiers = props.product.priceTiers;
    const n = totalQty.value;
    return (n >= t.minQty && (i === tiers.length - 1 || n < tiers[i + 1].minQty)) || (!n && i === 0);
};
</script>

<template>
    <div class="grid gap-4 lg:grid-cols-[1fr_320px]">
        <!-- variants -->
        <div class="space-y-4">
            <div v-if="product.priceTiers.length > 1 && !product.fixedPriceBdt" class="grid grid-cols-3 overflow-hidden rounded-lg ring-1 ring-line">
                <div v-for="(t, i) in product.priceTiers.slice(0, 3)" :key="t.minQty" class="p-3 text-center" :class="tierActive(t, i) ? 'bg-brand-soft' : 'bg-white'">
                    <p class="text-lg font-bold text-brand">{{ bdt(saleBdt(t.priceCny, settings, product)) }}</p>
                    <p class="text-xs text-muted">{{ t.minQty }}+ pcs</p>
                </div>
            </div>
            <p v-else class="text-2xl font-extrabold text-brand">{{ bdt(priceAt(undefined, 1)) }}</p>

            <div v-if="primary && secondary">
                <p class="mb-2 text-sm">
                    <span class="text-muted">{{ primary.name }}:</span>
                    <b>{{ primary.values.find((v) => v.vid === primaryVid)?.name }}</b>
                </p>
                <div class="flex flex-wrap gap-2">
                    <button
                        v-for="v in primary.values"
                        :key="v.vid"
                        type="button"
                        :title="v.name"
                        class="relative flex items-center gap-1.5 rounded-md bg-white p-1 pr-2 text-xs ring-2"
                        :class="v.vid === primaryVid ? 'ring-brand' : 'ring-line hover:ring-gray-400'"
                        @click="primaryVid = v.vid"
                    >
                        <span v-if="v.image" class="relative h-10 w-10 overflow-hidden rounded">
                            <ProductImage :src="v.image" :alt="v.name" :size="100" class="absolute inset-0 h-full w-full object-cover" />
                        </span>
                        <span v-else class="px-1 py-2">{{ v.name }}</span>
                        <span v-if="v.image" class="max-w-20 truncate">{{ v.name }}</span>
                        <span v-if="countFor(v.vid) > 0" class="absolute -top-2 -right-2 rounded-full bg-brand px-1.5 text-[10px] leading-4 font-bold text-white">
                            {{ countFor(v.vid) }}
                        </span>
                    </button>
                </div>
            </div>

            <div class="overflow-hidden rounded-lg ring-1 ring-line">
                <table class="w-full text-sm">
                    <thead class="bg-gray-50 text-left text-xs text-muted uppercase">
                        <tr>
                            <th class="px-3 py-2 font-medium">{{ secondary?.name ?? primary?.name ?? 'Item' }}</th>
                            <th class="px-3 py-2 font-medium">Price</th>
                            <th class="px-3 py-2 text-right font-medium">Quantity</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-line bg-white">
                        <tr v-for="r in rows" :key="r.key" :class="isOut(r) ? 'opacity-50' : ''">
                            <td class="px-3 py-2.5">{{ r.label }}</td>
                            <td class="px-3 py-2.5 font-semibold">{{ bdt(priceAt(r.sku)) }}</td>
                            <td class="px-3 py-2.5">
                                <div class="flex items-center justify-end gap-2">
                                    <span v-if="r.sku && r.sku.stock >= 0" class="hidden text-[11px] text-muted sm:inline">stock {{ r.sku.stock }}</span>
                                    <div class="flex items-center rounded-md ring-1 ring-line">
                                        <button
                                            type="button"
                                            :disabled="isOut(r) || !qty[r.key]"
                                            class="h-8 w-8 text-lg disabled:opacity-30"
                                            aria-label="Decrease"
                                            @click="change(r.key, -1)"
                                        >
                                            −
                                        </button>
                                        <span class="w-9 text-center tabular-nums">{{ qty[r.key] ?? 0 }}</span>
                                        <button
                                            type="button"
                                            :disabled="isOut(r)"
                                            class="h-8 w-8 text-lg text-brand disabled:opacity-30"
                                            aria-label="Increase"
                                            @click="change(r.key, 1, r.sku?.stock)"
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <p v-if="product.minOrderQty > 1" class="text-xs text-muted">Minimum order: {{ product.minOrderQty }} pcs</p>
        </div>

        <!-- shipping & payment panel -->
        <aside class="h-fit space-y-3 rounded-lg bg-white p-4 ring-1 ring-line lg:sticky lg:top-20">
            <div class="grid grid-cols-2 gap-2">
                <button type="button" class="rounded-lg p-2.5 text-left ring-2" :class="air ? 'bg-brand-soft ring-brand' : 'ring-line'" @click="cart.setShipping('AIR')">
                    <p class="text-sm font-semibold">✈️ By Air</p>
                    <p class="text-[11px] text-muted">৳{{ settings.airRatePerKg }}/৳{{ settings.airRateSpecialPerKg }} per kg</p>
                </button>
                <button type="button" class="rounded-lg p-2.5 text-left ring-2" :class="!air ? 'bg-brand-soft ring-brand' : 'ring-line'" @click="cart.setShipping('SEA')">
                    <p class="text-sm font-semibold">🚢 By Sea</p>
                    <p class="text-[11px] text-muted">৳{{ settings.seaRatePerKg }}/৳{{ settings.seaRateSpecialPerKg }} per kg · min {{ settings.seaMinKg }}kg</p>
                </button>
            </div>

            <dl class="space-y-1.5 text-sm">
                <div class="flex justify-between"><dt class="text-muted">Quantity</dt><dd class="font-medium">{{ totalQty }}</dd></div>
                <div class="flex justify-between"><dt class="text-muted">Product price</dt><dd class="font-medium">{{ bdt(productTotal) }}</dd></div>
                <div class="flex justify-between">
                    <dt class="text-muted">Pay now ({{ settings.advancePercent }}%)</dt>
                    <dd class="font-bold text-brand">{{ bdt(payNow) }}</dd>
                </div>
                <div class="flex justify-between"><dt class="text-muted">Pay on delivery</dt><dd class="font-medium">{{ bdt(productTotal - payNow) }}</dd></div>
                <p class="text-right text-[11px] text-muted">+ China local delivery & shipping charge (by weight)</p>
            </dl>

            <div class="rounded-md bg-red-50 p-3 text-[13px] ring-1 ring-red-100">
                <p v-if="product.weightKg" class="mb-1 font-medium text-ink">
                    Approx. weight: {{ product.weightKg }} kg / pc<template v-if="estWeight"> · total ≈ {{ estWeight.toFixed(2) }} kg</template>
                </p>
                <p class="font-semibold text-brand">
                    শিপিং চার্জ: ৳{{ air ? settings.airRatePerKg : settings.seaRatePerKg }} / ৳{{ air ? settings.airRateSpecialPerKg : settings.seaRateSpecialPerKg }} প্রতি কেজি
                </p>
                <p v-if="settings.shippingNotice" class="mt-1 leading-relaxed text-gray-700">{{ settings.shippingNotice }}</p>
            </div>

            <p v-if="belowMin" class="text-xs text-red-600">Select at least {{ product.minOrderQty }} pcs in total.</p>
            <p v-if="added" class="text-xs font-medium text-emerald-700">✓ Added to cart</p>

            <div class="grid grid-cols-2 gap-2">
                <button
                    type="button"
                    :disabled="!totalQty || belowMin"
                    class="rounded-md bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-40"
                    @click="addToCart(false)"
                >
                    Add to cart
                </button>
                <button
                    type="button"
                    :disabled="!totalQty || belowMin"
                    class="rounded-md bg-ink py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-40"
                    @click="addToCart(true)"
                >
                    Buy now
                </button>
            </div>
        </aside>
    </div>
</template>
