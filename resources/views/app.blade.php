<!DOCTYPE html>
<html lang="en">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="theme-color" content="#e3262f">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <meta name="description" content="Buy wholesale products from China (1688) with delivery across Bangladesh.">
        <link rel="icon" href="/icon.svg" type="image/svg+xml">
        {{-- Product photos come from the 1688 CDN: open the connection early. --}}
        <link rel="preconnect" href="https://cbu01.alicdn.com" crossorigin>
        <link rel="dns-prefetch" href="https://global-img-cdn.1688.com">
        @vite(['resources/css/app.css', 'resources/js/app.js', "resources/js/Pages/{$page['component']}.vue"])
        @inertiaHead
    </head>
    <body class="min-h-screen font-sans antialiased">
        @inertia
    </body>
</html>
