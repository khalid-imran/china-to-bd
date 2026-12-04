<script setup>
import { computed } from 'vue';
import { usePage } from '@inertiajs/vue3';

// Submit button + inline result for an Inertia useForm() form.
const props = defineProps({
    form: { type: Object, required: true },
    label: { type: String, required: true },
});
const page = usePage();
const error = computed(() => Object.values(props.form.errors)[0]);
</script>

<template>
    <div class="flex flex-wrap items-center gap-3">
        <button type="submit" :disabled="form.processing" class="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
            {{ form.processing ? 'Saving…' : label }}
        </button>
        <span v-if="error" class="text-sm text-red-600">{{ error }}</span>
        <span v-else-if="form.recentlySuccessful" class="text-sm text-emerald-700">✓ {{ page.props.flash?.success || 'Saved' }}</span>
    </div>
</template>
