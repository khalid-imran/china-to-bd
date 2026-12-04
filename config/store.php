<?php

// Store-specific settings read from .env. Prices, shipping rates and contact details
// live in the database (Admin → Settings) so they can change without a deploy.
return [

    // Data source for products: "otapi" (RapidAPI) or "mock" (sample data for development).
    'provider' => strtolower((string) env('PRODUCT_PROVIDER', 'otapi')),

    // true = never call the API; only products already saved in MySQL are shown.
    'offline' => (bool) preg_match('/^(1|true|yes|on)$/i', (string) env('PROVIDER_OFFLINE', '')),

    'rapidapi' => [
        'key' => trim((string) env('RAPIDAPI_KEY', '')),
        'host' => env('RAPIDAPI_HOST', 'otapi-1688.p.rapidapi.com') ?: 'otapi-1688.p.rapidapi.com',
        'language' => env('PROVIDER_LANGUAGE', 'en') ?: 'en',
        'timeout' => (int) env('RAPIDAPI_TIMEOUT', 15),
    ],

    // How long saved data counts as fresh before it is refreshed from the API.
    'product_ttl' => (int) env('PRODUCT_TTL_SECONDS', 86400),
    'search_ttl' => (int) env('SEARCH_TTL_SECONDS', 21600),

    // Products per search/category page (one API call fetches one page).
    'page_size' => 40,
    'max_page' => 50,

    'seed_admin' => [
        'phone' => env('SEED_ADMIN_PHONE', '01700000000'),
        'password' => env('SEED_ADMIN_PASSWORD', 'admin12345'),
    ],
];
