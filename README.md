# ImportBD — 1688 → Bangladesh import store (Laravel + Vue)

The same store as the Next.js version (`china-to-bd`), rebuilt for **cheap shared hosting**
(Hostinger Premium/Business, cPanel hosts): PHP + MySQL only, no Node.js on the server.

- **Laravel 12** (PHP 8.2+) — routes, database, API calls, admin actions
- **Inertia 2 + Vue 3** — every page is a Vue component, no separate API to maintain
- **Tailwind CSS 4** — same look as the Next.js version
- **MySQL / MariaDB** — products from 1688 are saved, so the paid API is called as little as possible

Customers browse 1688 products (via the Otapi 1688 API on RapidAPI), pay the product price
with bKash/Nagad, your China team buys and ships, and you deliver to the door.

## How it stays fast on shared hosting

| What | How |
|---|---|
| Product data | Saved in MySQL. A search/category page is 2 indexed queries. The API is only called for things never seen before. |
| Slow API calls | Pages that need the API show instantly with a skeleton and load the products right after (Inertia *deferred props*). Saved data is sent with the page. |
| Home page rows | First row loads with the page, lower rows load when scrolled into view. A nightly job refreshes them so visitors never wait. |
| Old product data | Shown at once; refreshed from the API **after** the response is sent (stale-while-revalidate). |
| Settings & categories | File cache, cleared when an admin saves. No query per page view. |
| JS / CSS | Built once on your PC (`npm run build`), committed in `public/build`. Each page is its own small file; Vue + Inertia are one cached `vendor` file. |
| Images | Loaded straight from the 1688 CDN at a smaller size (`_400x400.jpg`), lazy below the fold. |
| No queue worker | Background refresh runs after the response (`defer()`); the nightly sync runs from one cron entry. |

## Run it locally (Laragon on Windows)

Needs: Laragon with PHP 8.2+ and MySQL, Composer (included in Laragon).

```bash
cd D:\laragon\www\china-to-bd-laravel
composer install
copy .env.example .env          # then edit DB_* and RAPIDAPI_KEY
php artisan key:generate
php artisan migrate --seed      # tables + settings + 16 categories + admin account
```

Create the database first (HeidiSQL or `mysql -u root -e "create database china_to_bd_laravel"`).

Open **http://china-to-bd-laravel.test** (Laragon creates the address automatically; restart
Laragon if it doesn't). Admin: phone `01700000000`, password `admin12345` → change both.

### Re-use the products you already saved in the Next.js version

Both versions use the same tables. Copy them across (no API calls):

```bash
php artisan products:import-from china_to_bd                  # products + saved search pages
php artisan products:import-from china_to_bd --with-settings  # also categories + settings
```

### Changing the Vue pages

```bash
npm install
npm run dev     # live reload while you edit resources/js
npm run build   # before committing / uploading — the server never runs npm
```

## Useful commands

| Command | What it does | API calls |
|---|---|---|
| `php artisan api:test handbag` | Check the API key and the data mapping | 2 |
| `php artisan products:sync --home` | Refresh the home-page categories (runs nightly) | 8 |
| `php artisan products:sync 2` | Refresh every category, 2 pages each | 2 × categories |
| `php artisan products:prefetch 4` | Full details (colours/sizes) for 4 products of the first home category — works even in offline mode | 4 |
| `php artisan products:prefetch 741937132992` | Full details for one product | 1 |
| `php artisan products:import-from china_to_bd` | Copy saved products from the Next.js database | 0 |
| `php artisan demo:orders` / `demo:orders clear` | Add / remove sample orders for a demo | 0 |

## Saving API quota

- `PROVIDER_OFFLINE=1` in `.env` → the site never calls the API and only shows saved products
  (search then looks through saved product titles). Also happens automatically when `RAPIDAPI_KEY` is empty.
- Each search/category page = 1 call (40 products, saved). Each new product page = 1 call (saved for 24 h).
- Infinite scroll saves every new page, so the next visitor gets it from the database.

## Admin panel (`/admin`)

- **Dashboard** — payments to verify, orders to send to China, API status.
- **Orders** — verify bKash/Nagad TrxIDs, update status, enter the real weight (shipping charge is
  calculated), record cash, print the **China order sheet** (grouped by supplier, WhatsApp-ready text).
- **Products** — every saved product. Change the title, set a fixed ৳ price or own markup, weight,
  feature on the home page, hide. API refreshes never overwrite these.
- **Price changes** — when 1688 changes a price, customers keep paying the old price until you
  accept the new one or keep the old one.
- **Categories** — name, emoji, API keyword, order, show on home.
- **Settings** — CNY rate, markup, advance %, shipping rates, bKash/Nagad numbers, contact details.

## Project map

```
app/Services/Products/   OtapiProvider (API + mapping), MockProvider, ProductService (cache layer, price-change hold)
app/Services/            CheckoutService (server-side prices for the cart)
app/Support/             Pricing, Text (title cleaning, phone), LinkParser, OrderStatus, OrderData
app/Http/Controllers/    Store, Auth, Checkout, Account, ImageSearch, Admin/*
app/Console/Commands/    products:sync, products:prefetch, api:test, products:import-from, demo:orders
resources/js/Pages/      Vue pages (Home, Category, Search, Product, Cart, Checkout, Account/*, Admin/*)
resources/js/lib/        pricing.js (same maths as Pricing.php), cart.js (localStorage), format.js
database/migrations/     schema (same as the Next.js version)
```

Deploying: see **[DEPLOY-HOSTINGER.md](DEPLOY-HOSTINGER.md)**.
