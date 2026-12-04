<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Admin pages: the role is read from the database on every request, so a removed admin loses access at once. */
class EnsureAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user) {
            return redirect()->guest(route('login', ['next' => '/'.ltrim($request->path(), '/')]));
        }
        if (! $user->isAdmin()) {
            return redirect('/');
        }

        return $next($request);
    }
}
