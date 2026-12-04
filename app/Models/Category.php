<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Category extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['show_on_home' => 'boolean', 'is_active' => 'boolean', 'sort_order' => 'integer'];
    }

    /** Active categories in menu order (cached; cleared when an admin saves a category). */
    public static function active(): array
    {
        static $memo = null;

        return $memo ??= Cache::rememberForever('store.categories.v1', fn () => static::query()
            ->where('is_active', true)
            ->orderBy('sort_order')->orderBy('id')
            ->get(['id', 'name', 'slug', 'keyword', 'icon', 'show_on_home'])
            ->map(fn (self $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'slug' => $c->slug,
                'keyword' => $c->keyword,
                'icon' => $c->icon,
                'showOnHome' => $c->show_on_home,
            ])->all());
    }

    public static function bySlug(string $slug): ?array
    {
        foreach (static::active() as $c) {
            if ($c['slug'] === $slug) {
                return $c;
            }
        }

        return null;
    }

    public static function forgetCache(): void
    {
        Cache::forget('store.categories.v1');
    }
}
