<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'cny_rate' => 'float',
            'markup_percent' => 'float',
            'weight_kg' => 'float',
            'product_total' => 'integer',
            'advance_amount' => 'integer',
            'paid_amount' => 'integer',
            'china_local_fee' => 'integer',
            'shipping_charge' => 'integer',
            'ship_rate_per_kg' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class)->orderBy('id');
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class)->orderBy('id');
    }

    public function events(): HasMany
    {
        return $this->hasMany(OrderEvent::class)->orderBy('id');
    }

    /** Everything still owed: products + China delivery + shipping − paid. */
    public function due(): int
    {
        return $this->product_total + $this->china_local_fee + $this->shipping_charge - $this->paid_amount;
    }
}
