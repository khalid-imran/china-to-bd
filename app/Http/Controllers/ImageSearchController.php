<?php

namespace App\Http\Controllers;

use App\Services\Products\MockProvider;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Response;

/**
 * Customer uploads a photo → we store it and send its public URL (APP_URL/uploads/<file>) to the
 * provider's image search. The provider must be able to download it, so this only works on a
 * public domain (not on localhost). With PRODUCT_PROVIDER=mock it works everywhere.
 */
class ImageSearchController extends Controller
{
    private const TYPES = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];

    private static function dir(): string
    {
        return storage_path('app/uploads');
    }

    public function store(Request $request): JsonResponse
    {
        $file = $request->file('image');
        if (! $file || ! $file->isValid()) {
            return response()->json(['error' => 'No image received'], 400);
        }
        $ext = self::TYPES[$file->getMimeType()] ?? null;
        if (! $ext) {
            return response()->json(['error' => 'Use a JPG, PNG or WebP image'], 400);
        }
        if ($file->getSize() > 4 * 1024 * 1024) {
            return response()->json(['error' => 'Image must be under 4 MB'], 400);
        }
        $name = Str::uuid()->toString().".{$ext}";
        $file->move(self::dir(), $name);

        return response()->json(['url' => "/search?img={$name}"]);
    }

    public function show(string $name): BinaryFileResponse
    {
        abort_unless(preg_match('/^[a-f0-9-]{36}\.(jpg|png|webp)$/', $name), 404);
        $path = self::dir().DIRECTORY_SEPARATOR.$name;
        abort_unless(is_file($path), 404);

        return response()->file($path, ['Cache-Control' => 'public, max-age=31536000, immutable']);
    }

    /** Generated placeholder photos for the mock provider (no external requests). */
    public function mock(string $seed): Response
    {
        abort_unless(preg_match('/^\d{6,16}(-\d{1,2})?$/', $seed), 404);

        return response(MockProvider::svg($seed), 200, [
            'Content-Type' => 'image/svg+xml',
            'Cache-Control' => 'public, max-age=31536000, immutable',
        ]);
    }
}
