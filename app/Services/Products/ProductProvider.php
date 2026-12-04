<?php

namespace App\Services\Products;

/**
 * A source of 1688 product data. Every provider converts its own response into the
 * same array shapes (camelCase keys, also used by the Vue pages):
 *
 * Summary: id (string, digits), title, titleOriginal?, mainImage, priceCny, sold, vendorId?, vendorName?,
 *          sourceUrl, weightKg?, minOrderQty
 * Detail:  Summary + images[], props[{pid,name,values[{vid,name,image?}]}], skus[{id,props{pid:vid},priceCny,stock}],
 *          priceTiers[{minQty,priceCny}], specs[{name,value}], vendorScore?, videoUrl?, mapVersion
 *          (stock -1 = unknown)
 */
interface ProductProvider
{
    /** Short name, part of the search-cache key ("otapi", "mock"). */
    public function name(): string;

    /** @return array{total: int, items: array<int, array<string, mixed>>} */
    public function search(?string $keyword, ?string $imageUrl, int $page, int $pageSize): array;

    /** @return array<string, mixed>|null null = the offer no longer exists */
    public function getProduct(string $id): ?array;
}
