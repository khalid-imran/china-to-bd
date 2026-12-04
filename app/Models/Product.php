<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Saved 1688 offer. Catalogue reads go through App\Services\Products\ProductService
 * (lean query-builder selects); this model is used by the admin screens.
 */
class Product extends Model
{
    public $incrementing = false;

    public $timestamps = false;

    protected $keyType = 'int';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'detail' => 'array',
            'price_cny' => 'float',
            'weight_kg' => 'float',
            'markup_percent' => 'float',
            'weight_override_kg' => 'float',
            'held_price_cny' => 'float',
            'prev_price_cny' => 'float',
            'is_hidden' => 'boolean',
            'is_featured' => 'boolean',
            'price_change_pending' => 'boolean',
            'detail_fetched_at' => 'datetime',
            'fetched_at' => 'datetime',
            'updated_at' => 'datetime',
            'price_changed_at' => 'datetime',
        ];
    }
}
