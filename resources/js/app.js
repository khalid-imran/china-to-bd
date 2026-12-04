import '../css/app.css';

import { createApp, h } from 'vue';
import { createInertiaApp } from '@inertiajs/vue3';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import StoreLayout from './Layouts/StoreLayout.vue';
import AdminLayout from './Layouts/AdminLayout.vue';

const appName = import.meta.env.VITE_APP_NAME || 'ImportBD';

createInertiaApp({
    title: (title) => (title ? `${title} | ${appName}` : appName),
    // Each page is its own chunk: visitors only download the pages they open.
    resolve: async (name) => {
        const page = await resolvePageComponent(`./Pages/${name}.vue`, import.meta.glob('./Pages/**/*.vue'));
        // Persistent layouts: header, sidebar and cart stay mounted between page visits.
        if (page.default.layout === undefined) {
            page.default.layout = name.startsWith('Admin/') ? AdminLayout : StoreLayout;
        }
        return page;
    },
    setup({ el, App, props, plugin }) {
        createApp({ render: () => h(App, props) })
            .use(plugin)
            .mount(el);
    },
    progress: {
        color: '#e3262f',
        delay: 150,
    },
});
