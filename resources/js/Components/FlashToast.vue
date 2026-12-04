<script setup>
import { ref, watch } from 'vue';
import { usePage } from '@inertiajs/vue3';

// Shows the flash message a controller set with ->with('success'|'error', '...').
const page = usePage();
const msg = ref(null);
let timer;

watch(
    () => page.props.flash,
    (f) => {
        const text = f?.error || f?.success;
        if (!text) return;
        msg.value = { text, error: Boolean(f.error) };
        clearTimeout(timer);
        timer = setTimeout(() => (msg.value = null), 5000);
    },
    { immediate: true, deep: true },
);
</script>

<template>
    <Transition
        enter-from-class="translate-y-2 opacity-0"
        enter-active-class="transition duration-200"
        leave-to-class="opacity-0"
        leave-active-class="transition duration-200"
    >
        <div
            v-if="msg"
            role="status"
            class="no-print fixed bottom-20 left-1/2 z-50 max-w-[90vw] -translate-x-1/2 rounded-lg px-4 py-2.5 text-sm font-medium text-white shadow-lg"
            :class="msg.error ? 'bg-red-600' : 'bg-emerald-600'"
            @click="msg = null"
        >
            {{ msg.text }}
        </div>
    </Transition>
</template>
