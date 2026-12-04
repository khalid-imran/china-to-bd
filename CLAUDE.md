# Project notes for AI assistants

Laravel 12 + Inertia 2 + Vue 3 + Tailwind 4 port of the Next.js store in `../china-to-bd`.
Target: Hostinger **shared** hosting — PHP + MySQL only, no Node on the server, no queue worker, no Redis.

## Rules
- Build assets locally (`npm run build`) and commit `public/build`; the server never runs npm.
- Never call the 1688 API in a loop or on every request. All reads go through `ProductService`
  (MySQL first). Anything that may call the API in a page must be an Inertia deferred/optional prop
  or run after the response (`Illuminate\Support\defer`).
- Prices: `app/Support/Pricing.php` and `resources/js/lib/pricing.js` must stay identical. The
  server re-prices the cart at checkout; never trust browser prices.
- Admin overrides (custom_title, fixed_price_bdt, markup_percent, weight_override_kg, is_hidden,
  is_featured) are never written by API refreshes. Price changes are held for admin review.
- Schema = the Next.js schema (same table/column names) so `products:import-from` works.
- Dates are stored in UTC (MySQL session +00:00); shown in Asia/Dhaka by `format.js`.
- Settings/categories are file-cached: call `Setting::forgetCache()` / `Category::forgetCache()` after writes.
- Commits: author Ridwanul Hafiz <ridwanul.hafiz@gmail.com>, no AI attribution lines.

## Commands
- `php artisan api:test handbag` · `products:sync --home` · `products:prefetch 4` · `products:import-from china_to_bd` · `demo:orders`
