<script setup>
import { useForm } from '@inertiajs/vue3';
import FormActions from './FormActions.vue';

const props = defineProps({ category: { type: Object, default: null } });
const c = props.category;
const form = useForm({
    id: c?.id ?? null,
    icon: c?.icon ?? '',
    name: c?.name ?? '',
    keyword: c?.keyword ?? '',
    slug: c?.slug ?? '',
    sortOrder: c?.sortOrder ?? 100,
    showOnHome: c?.showOnHome ?? true,
    isActive: c?.isActive ?? true,
});
function submit() {
    form.post('/admin/categories', {
        preserveScroll: true,
        onSuccess: () => {
            if (!c) form.reset();
        },
    });
}
const input = 'w-full rounded-md border border-line px-2.5 py-1.5 text-sm';
</script>

<template>
    <form class="space-y-2" @submit.prevent="submit">
        <div class="grid items-end gap-2 sm:grid-cols-[60px_1fr_1fr_1fr_80px_auto_auto]">
            <label class="text-xs text-muted">Icon<input v-model="form.icon" placeholder="🛍️" :class="input" /></label>
            <label class="text-xs text-muted">Name<input v-model="form.name" required :class="input" /></label>
            <label class="text-xs text-muted">API keyword<input v-model="form.keyword" required placeholder="e.g. handbag" :class="input" /></label>
            <label class="text-xs text-muted">URL slug<input v-model="form.slug" placeholder="auto from name" :class="input" /></label>
            <label class="text-xs text-muted">Order<input v-model="form.sortOrder" type="number" :class="input" /></label>
            <label class="flex items-center gap-1.5 pb-2 text-xs"><input v-model="form.showOnHome" type="checkbox" /> Home</label>
            <label class="flex items-center gap-1.5 pb-2 text-xs"><input v-model="form.isActive" type="checkbox" /> Active</label>
        </div>
        <FormActions :form="form" :label="c ? 'Save' : 'Add'" />
    </form>
</template>
