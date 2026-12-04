<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->web(append: [
            \App\Http\Middleware\HandleInertiaRequests::class,
            \Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets::class,
        ]);
        $middleware->alias([
            'admin' => \App\Http\Middleware\EnsureAdmin::class,
        ]);
        // Not signed in → login page, then back to where they were going.
        $middleware->redirectGuestsTo(fn (Request $request) => route('login', ['next' => $request->getRequestUri()]));
        $middleware->redirectUsersTo('/');
        // Shared hosting / Cloudflare sit in front of PHP: trust their forwarded https/IP headers.
        $middleware->trustProxies(at: '*');
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Friendly error pages in the store's own look (full Laravel error page while developing).
        $exceptions->respond(function (Response $response, Throwable $e, Request $request) {
            $status = $response->getStatusCode();
            $friendly = in_array($status, [403, 404, 419, 500, 503], true)
                && ! $request->expectsJson()
                && ($status !== 500 || ! config('app.debug'));
            if (! $friendly) {
                return $response;
            }
            if ($status === 419) {
                return back()->with('error', 'The page expired, please try again.');
            }

            try {
                // A 404 for an unknown URL happens before the web middleware ran: share what the layout needs.
                if (Inertia::getShared('settings') === null) {
                    Inertia::share([
                        'auth' => ['user' => null],
                        'settings' => \App\Models\Setting::current(),
                        'categories' => array_map(fn ($c) => ['id' => $c['id'], 'name' => $c['name'], 'slug' => $c['slug'], 'icon' => $c['icon']], \App\Models\Category::active()),
                        'flash' => ['success' => null, 'error' => null],
                        'priceChangeCount' => null,
                    ]);
                }

                return Inertia::render('Error', ['status' => $status])->toResponse($request)->setStatusCode($status);
            } catch (Throwable) {
                return $response; // e.g. the database is down: plain error page
            }
        });
    })->create();
