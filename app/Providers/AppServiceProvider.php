<?php

namespace App\Providers;

use App\Services\Products\MockProvider;
use App\Services\Products\OtapiProvider;
use App\Services\Products\ProductProvider;
use App\Services\Products\ProductService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\ServiceProvider;
use InvalidArgumentException;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        // Pick the data source from PRODUCT_PROVIDER. Add new providers here (e.g. TMAPI, official 1688).
        $this->app->singleton(ProductProvider::class, function () {
            $name = config('store.provider');

            return match ($name) {
                'otapi' => new OtapiProvider(
                    config('store.rapidapi.key'),
                    config('store.rapidapi.host'),
                    config('store.rapidapi.language'),
                    config('store.rapidapi.timeout'),
                ),
                'mock' => new MockProvider,
                default => throw new InvalidArgumentException("Unknown PRODUCT_PROVIDER \"{$name}\". Use \"otapi\" or \"mock\"."),
            };
        });

        $this->app->singleton(ProductService::class, fn () => new ProductService(
            providerName: config('store.provider'),
            offlineFlag: (bool) config('store.offline'),
            apiKey: (string) config('store.rapidapi.key'),
            productTtl: (int) config('store.product_ttl'),
            searchTtl: (int) config('store.search_ttl'),
            pageSize: (int) config('store.page_size'),
            maxPage: (int) config('store.max_page'),
        ));
    }

    public function boot(): void
    {
        // Catch N+1 queries and typos in attribute names while developing.
        Model::shouldBeStrict(! $this->app->isProduction());
    }
}
