<?php

namespace App\Http\Middleware;

use App\Models\Category;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /** The root template that's loaded on the first page visit. */
    protected $rootView = 'app';

    /** Asset version: a new build makes open tabs do a full reload. */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Props every page gets. Settings and categories come from the file cache, so this
     * costs no database query on a normal page view.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        $isAdminArea = $user?->isAdmin() && $request->is('admin', 'admin/*');

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user ? ['id' => $user->id, 'name' => $user->name, 'role' => $user->role] : null,
            ],
            'settings' => fn () => Setting::current(),
            'categories' => fn () => array_map(
                fn ($c) => ['id' => $c['id'], 'name' => $c['name'], 'slug' => $c['slug'], 'icon' => $c['icon']],
                Category::active(),
            ),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            // Badge in the admin menu.
            'priceChangeCount' => $isAdminArea
                ? fn () => DB::table('products')->where('price_change_pending', true)->count()
                : null,
        ];
    }
}
