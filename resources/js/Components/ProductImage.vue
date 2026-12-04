<script setup>
import { ref, watch } from 'vue';
import { sized } from '@/lib/image';

// Product photo: asks the 1688 CDN for a smaller copy, falls back to the original, then to a placeholder.
const props = defineProps({
    src: { type: String, default: '' },
    alt: { type: String, default: '' },
    size: { type: Number, default: 0 }, // CDN size in px (0 = original)
    eager: { type: Boolean, default: false }, // above the fold: load now, high priority
});

const current = ref(sized(props.src, props.size));
watch(
    () => [props.src, props.size],
    () => (current.value = sized(props.src, props.size)),
);

function onError() {
    if (current.value !== props.src && props.src) current.value = props.src;
    else if (current.value !== '/placeholder.svg') current.value = '/placeholder.svg';
}
</script>

<template>
    <img
        :src="current"
        :alt="alt"
        :loading="eager ? 'eager' : 'lazy'"
        :fetchpriority="eager ? 'high' : 'auto'"
        decoding="async"
        referrerpolicy="no-referrer"
        draggable="false"
        @error="onError"
    />
</template>
