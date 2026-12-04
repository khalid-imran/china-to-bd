<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OrderItem extends Model
{
    public $timestamps = false;

    protected $guarded = [];

    protected function casts(): array
    {
        return ['unit_cny' => 'float', 'weight_kg' => 'float', 'quantity' => 'integer', 'unit_bdt' => 'integer', 'line_bdt' => 'integer'];
    }
}
