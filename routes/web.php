<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\Admin;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\ImageSearchController;
use App\Http\Controllers\StoreController;
use Illuminate\Support\Facades\Route;

// ── Store ───────────────────────────────────────────────────
Route::get('/', [StoreController::class, 'home']);
Route::get('/category/{slug}', [StoreController::class, 'category']);
Route::get('/search', [StoreController::class, 'search']);
Route::get('/product/{id}', [StoreController::class, 'product'])->where('id', '\d{6,16}');
Route::get('/products/more', [StoreController::class, 'more'])->middleware('throttle:60,1');
Route::get('/how-to-order', [StoreController::class, 'howToOrder']);
Route::get('/cart', [StoreController::class, 'cart']);

Route::post('/image-search', [ImageSearchController::class, 'store'])->middleware('throttle:10,1');
Route::get('/uploads/{name}', [ImageSearchController::class, 'show']);
Route::get('/mock-img/{seed}', [ImageSearchController::class, 'mock']);

// ── Sign in ─────────────────────────────────────────────────
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::get('/register', [AuthController::class, 'showRegister']);
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
});
Route::post('/logout', [AuthController::class, 'logout'])->middleware('auth');

// ── Customer ────────────────────────────────────────────────
Route::middleware('auth')->group(function () {
    Route::get('/checkout', [CheckoutController::class, 'show']);
    Route::post('/checkout/quote', [CheckoutController::class, 'quote'])->middleware('throttle:30,1');
    Route::post('/checkout', [CheckoutController::class, 'place'])->middleware('throttle:10,1');

    Route::get('/account/orders', [AccountController::class, 'orders']);
    Route::get('/account/orders/{orderNo}', [AccountController::class, 'show']);
    Route::post('/account/orders/{orderNo}/pay', [AccountController::class, 'pay'])->middleware('throttle:10,1');
    Route::post('/account/orders/{orderNo}/cancel', [AccountController::class, 'cancel']);
});

// ── Admin ───────────────────────────────────────────────────
Route::prefix('admin')->middleware('admin')->group(function () {
    Route::get('/', Admin\DashboardController::class);

    Route::get('/orders', [Admin\OrderController::class, 'index']);
    Route::get('/orders/{order}', [Admin\OrderController::class, 'show'])->whereNumber('order');
    Route::get('/orders/{order}/sheet', [Admin\OrderController::class, 'sheet'])->whereNumber('order');
    Route::post('/orders/{order}/status', [Admin\OrderController::class, 'status'])->whereNumber('order');
    Route::post('/orders/{order}/weight', [Admin\OrderController::class, 'weight'])->whereNumber('order');
    Route::post('/orders/{order}/cash', [Admin\OrderController::class, 'cash'])->whereNumber('order');
    Route::post('/payments/{payment}/review', [Admin\OrderController::class, 'reviewPayment'])->whereNumber('payment');

    Route::get('/products', [Admin\ProductController::class, 'index']);
    Route::get('/products/{id}', [Admin\ProductController::class, 'edit'])->whereNumber('id');
    Route::post('/products/{id}', [Admin\ProductController::class, 'update'])->whereNumber('id');
    Route::post('/products/{id}/flag', [Admin\ProductController::class, 'flag'])->whereNumber('id');
    Route::post('/products/{id}/reset', [Admin\ProductController::class, 'reset'])->whereNumber('id');
    Route::post('/products/{id}/refresh', [Admin\ProductController::class, 'refresh'])->whereNumber('id');

    Route::get('/price-changes', [Admin\ProductController::class, 'priceChanges']);
    Route::post('/price-changes/accept-all', [Admin\ProductController::class, 'acceptAllPrices']);
    Route::post('/price-changes/{id}/accept', [Admin\ProductController::class, 'acceptPrice'])->whereNumber('id');
    Route::post('/price-changes/{id}/keep', [Admin\ProductController::class, 'keepPrice'])->whereNumber('id');

    Route::get('/categories', [Admin\CategoryController::class, 'index']);
    Route::post('/categories', [Admin\CategoryController::class, 'save']);
    Route::post('/categories/{category}/refresh', [Admin\CategoryController::class, 'refresh'])->whereNumber('category');

    Route::get('/settings', [Admin\SettingsController::class, 'edit']);
    Route::post('/settings', [Admin\SettingsController::class, 'update']);
});
