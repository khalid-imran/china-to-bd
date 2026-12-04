<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Text;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AuthController extends Controller
{
    /** Only same-site paths, never "//evil.com". */
    private static function safeNext(?string $v): string
    {
        $v = (string) $v;

        return str_starts_with($v, '/') && ! str_starts_with($v, '//') ? $v : '/';
    }

    public function showLogin(Request $request): Response
    {
        return Inertia::render('Auth', ['mode' => 'login', 'next' => self::safeNext($request->query('next'))]);
    }

    public function showRegister(Request $request): Response
    {
        return Inertia::render('Auth', ['mode' => 'register', 'next' => self::safeNext($request->query('next'))]);
    }

    public function login(Request $request): RedirectResponse|\Symfony\Component\HttpFoundation\Response
    {
        $phone = Text::bdPhone($request->input('phone'));
        $password = (string) $request->input('password');
        if (! $phone || $password === '') {
            throw ValidationException::withMessages(['phone' => 'Enter your mobile number and password.']);
        }
        // Same message for unknown number and wrong password (don't reveal which accounts exist).
        if (! Auth::attempt(['phone' => $phone, 'password' => $password], true)) {
            throw ValidationException::withMessages(['phone' => 'Wrong mobile number or password.']);
        }
        $request->session()->regenerate();

        $next = self::safeNext($request->input('next'));
        $to = $request->user()->isAdmin() && $next === '/' ? '/admin' : $next;

        // Admin pages use a different layout: a full page load keeps things simple.
        return str_starts_with($to, '/admin') ? Inertia::location($to) : redirect($to);
    }

    public function register(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['required', 'string'],
            'password' => ['required', 'string', 'min:6', 'max:100'],
        ], [
            'name.*' => 'Enter your name',
            'password.min' => 'Password must be at least 6 characters',
        ]);
        $phone = Text::bdPhone($data['phone']);
        if (! $phone) {
            throw ValidationException::withMessages(['phone' => 'Enter a valid Bangladeshi mobile number (01XXXXXXXXX).']);
        }
        if (User::query()->where('phone', $phone)->exists()) {
            throw ValidationException::withMessages(['phone' => 'An account with this number already exists. Please sign in.']);
        }

        $user = User::query()->create([
            'name' => trim($data['name']),
            'phone' => $phone,
            'password_hash' => Hash::make($data['password']),
            'role' => 'CUSTOMER',
        ]);
        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect(self::safeNext($request->input('next')));
    }

    public function logout(Request $request): \Symfony\Component\HttpFoundation\Response
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return Inertia::location('/');
    }
}
