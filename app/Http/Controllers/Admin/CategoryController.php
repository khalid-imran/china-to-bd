<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Services\Products\ProductService;
use App\Support\Text;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class CategoryController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Categories', [
            'categories' => Category::query()->orderBy('sort_order')->orderBy('id')->get()->map(fn (Category $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'slug' => $c->slug,
                'keyword' => $c->keyword,
                'icon' => $c->icon,
                'sortOrder' => $c->sort_order,
                'showOnHome' => $c->show_on_home,
                'isActive' => $c->is_active,
            ])->all(),
        ]);
    }

    public function save(Request $request): RedirectResponse
    {
        $d = $request->validate([
            'id' => ['nullable', 'integer'],
            'name' => ['required', 'string', 'min:2', 'max:100'],
            'slug' => ['nullable', 'string', 'max:120'],
            'keyword' => ['required', 'string', 'min:2', 'max:255'],
            'icon' => ['nullable', 'string', 'max:16'],
            'sortOrder' => ['required', 'integer', 'min:0', 'max:100000'],
            'showOnHome' => ['boolean'],
            'isActive' => ['boolean'],
        ]);
        $values = [
            'name' => trim($d['name']),
            'slug' => Text::slugify(($d['slug'] ?? '') ?: $d['name']),
            'keyword' => trim($d['keyword']),
            'icon' => trim((string) ($d['icon'] ?? '')) ?: null,
            'sort_order' => (int) $d['sortOrder'],
            'show_on_home' => (bool) ($d['showOnHome'] ?? false),
            'is_active' => (bool) ($d['isActive'] ?? false),
        ];
        if ($values['slug'] === '') {
            return back()->withErrors(['slug' => 'Use letters or numbers in the name or slug.']);
        }
        try {
            if (! empty($d['id'])) {
                Category::query()->whereKey($d['id'])->update($values);
            } else {
                Category::query()->create($values);
            }
        } catch (UniqueConstraintViolationException) {
            return back()->withErrors(['slug' => 'That slug is already used.']);
        }
        Category::forgetCache();

        return back()->with('success', ! empty($d['id']) ? 'Category updated' : 'Category added');
    }

    /** Pull fresh products for a category from the API now (instead of waiting for the nightly sync). */
    public function refresh(Category $category, ProductService $products): RedirectResponse
    {
        if ($reason = $products->offlineReason()) {
            return back()->with('error', "Can't refresh: {$reason}.");
        }
        try {
            $r = $products->search($category->keyword, null, 1, force: true);
        } catch (Throwable $e) {
            return back()->with('error', 'API error: '.$e->getMessage());
        }

        return back()->with('success', "{$category->name}: ".count($r['items'] ?? []).' products updated.');
    }
}
