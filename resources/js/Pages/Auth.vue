<script setup>
import { computed } from 'vue';
import { Head, Link, useForm } from '@inertiajs/vue3';

const props = defineProps({
    mode: { type: String, required: true }, // login | register
    next: { type: String, default: '/' },
});

const form = useForm({ name: '', phone: '', password: '', next: props.next });
const isLogin = computed(() => props.mode === 'login');
const error = computed(() => Object.values(form.errors)[0]);

function submit() {
    form.post(isLogin.value ? '/login' : '/register', { onFinish: () => form.reset('password') });
}

const input = 'mt-1 w-full rounded-md border border-line px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15';
</script>

<template>
    <Head :title="isLogin ? 'Sign in' : 'Create account'">
        <meta name="robots" content="noindex" />
    </Head>
    <div class="mx-auto max-w-sm px-3 py-10">
        <div class="rounded-xl bg-white p-6 ring-1 ring-line">
            <h1 class="mb-4 text-xl font-bold">{{ isLogin ? 'Sign in' : 'Create account' }}</h1>
            <form class="space-y-3" @submit.prevent="submit">
                <label v-if="!isLogin" class="block text-sm">
                    Full name
                    <input v-model="form.name" required autocomplete="name" :class="input" />
                </label>
                <label class="block text-sm">
                    Mobile number
                    <input v-model="form.phone" required inputmode="tel" placeholder="01XXXXXXXXX" autocomplete="tel" :class="input" />
                </label>
                <label class="block text-sm">
                    Password
                    <input
                        v-model="form.password"
                        type="password"
                        required
                        minlength="6"
                        :autocomplete="isLogin ? 'current-password' : 'new-password'"
                        :class="input"
                    />
                </label>
                <p v-if="error" class="rounded-md bg-red-50 p-2.5 text-sm text-red-700">{{ error }}</p>
                <button :disabled="form.processing" class="w-full rounded-md bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
                    {{ form.processing ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account' }}
                </button>
                <p class="text-center text-sm text-muted">
                    <template v-if="isLogin">
                        New here?
                        <Link :href="`/register?next=${encodeURIComponent(next)}`" class="font-medium text-brand">Create an account</Link>
                    </template>
                    <template v-else>
                        Already have an account?
                        <Link :href="`/login?next=${encodeURIComponent(next)}`" class="font-medium text-brand">Sign in</Link>
                    </template>
                </p>
            </form>
        </div>
    </div>
</template>
