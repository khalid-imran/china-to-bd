# China → Bangladesh import store (1688)

An online store that shows **1688.com wholesale products** with Bangladeshi Taka prices. Customers order and pay with bKash/Nagad. The store's China team buys the goods and ships them to Bangladesh, and the customer pays shipping by weight on delivery.

Layout follows the usual BD China-import sites: a category sidebar, search by keyword, 1688 link or photo, variant tables, an Air/Sea shipping panel and per-kg shipping.

## Features

**Storefront**
- Home page with streamed category sections, category pages and search.
- Search by keyword, a pasted **1688 link** (opens the product directly) or **image** (camera button).
- Product page with:
  - a gallery;
  - **wholesale price tiers** (1+, 50+, 200+ pcs);
  - colour swatches and a size × quantity table with stock;
  - an **Air/Sea** shipping panel, pay-now / pay-on-delivery split, approximate weight and a Bangla shipping notice.
- Cart (saved in the browser) and checkout with the 64 districts.
- The server re-prices every item at checkout. Browser prices are never trusted.
- Customer account with:
  - an order timeline (9 steps);
  - **bKash/Nagad payment with TrxID**;
  - paying the remaining amount after weighing;
  - cancelling before payment.

**Admin panel** (`/admin`)
- Dashboard: payments to verify, orders to send to China, in transit, arrived, problems, orders today.
- Order list with status tabs, search by order number or phone, and fast keyset pagination.
- Order page:
  - verify or reject payments;
  - change status with a customer note;
  - enter the **real weight** so the shipping charge is calculated, plus any China local fee;
  - record cash payments.
- **China order sheet**: a printable or PDF purchase list grouped by supplier, with 1688 links, variants, quantities and CNY prices, plus a **"Copy for WhatsApp"** button.
- Settings:
  - CNY rate, markup %, advance %;
  - air/sea per-kg rates (regular and special);
  - bKash/Nagad numbers, contact details, addresses, shipping notice.
- Categories: name, emoji icon, the API search keyword, sort order, show on home, and a "Refresh now" button.
- **Products:** every product saved in the database, with search and filters (featured, edited, hidden, full details, search data only). Per product the admin can set:
  - a custom title;
  - a **fixed ৳ price** or a per-product markup %;
  - a weight override;
  - **hide** from the store, or **feature** on the home page;
  - "Refresh from 1688" (1 API call).

  API refreshes never overwrite these changes.
- **Price changes:** when a refresh finds a new 1688 price, customers keep paying the **old price** until the admin chooses **Accept new price** or **Keep old price**. It also has an "Accept all" button and a badge in the menu.

## Tech stack

| Part | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router, Server Components, Server Actions), React 19, TypeScript |
| Styling | Tailwind CSS 4, system fonts (no web-font download) |
| Database | MySQL 8 or MariaDB 10.6+, **Drizzle ORM** + `mysql2` (no engine binary, lightweight) |
| Auth | Phone + password, bcrypt, signed JWT in an httpOnly cookie |
| Product data | Pluggable provider: `mock` (built-in samples) or `otapi` (Otapi 1688 on RapidAPI) |

### Why it's fast

- **Your database is the cache.** The 1688 API is only called when we don't already have fresh data:
  - search pages are cached for 6 hours and product details for 24 hours (configurable);
  - a stale product is shown instantly and refreshed in the background (`after()`).
- **Two cache layers.** The Next.js data cache (`unstable_cache`) sits on top of MySQL, so most page views don't touch the database at all.
- **Background sync.** `npm run sync` (cron) refreshes category pages, so visitors never wait for the API.
- **Small pages.**
  - Pages render on the server. JavaScript runs only where needed: cart, variant picker, search box and checkout.
  - First-load JS is about 103–116 kB, mostly the React runtime.
  - Homepage sections stream in with `<Suspense>`.
  - Off-screen rows use `content-visibility`.
- **Images.** 1688 images are resized and converted to AVIF/WebP by `next/image`, lazy-loaded and cached for 7 days.
- **Indexed queries.**
  - Every list query has a matching index.
  - Search results are written with one batched `INSERT … ON DUPLICATE KEY UPDATE`.
  - Admin pagination uses keyset (no `OFFSET`).
  - API calls happen **outside** DB transactions.

Measured on the test server: category page 13 ms, product page 18 ms, home 60 ms (server time, cached).

## Run it locally (Windows + Laragon)

You need **Node.js 20 or newer** and **MySQL** (Laragon's MySQL 8 is fine).

1. **Create the database.** In Laragon start MySQL, open HeidiSQL (or Laragon → Database), and run:
   ```sql
   CREATE DATABASE china_to_bd CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. **Configure.** Copy `.env.example` to `.env`:
   - `DATABASE_URL` — the Laragon default works as is: `mysql://root:@127.0.0.1:3306/china_to_bd`;
   - `AUTH_SECRET` — any long random string. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
3. **Install and set up the database:**
   ```bash
   npm install
   npm run db:migrate   # creates the tables
   npm run db:seed      # settings, 16 categories, admin account
   ```
4. **Start:**
   ```bash
   npm run dev
   ```
   - Open http://localhost:3000.
   - Admin: http://localhost:3000/admin, phone **01700000000**, password **admin12345** (change these in `.env` before seeding on a real server).
   - First, go to **Admin → Settings** and enter the bKash/Nagad numbers, rates and contact details.

The site starts with **sample products** (`PRODUCT_PROVIDER="mock"`), so you can build and demo everything without an API key.

## Switching to real 1688 data

1. Subscribe to **Otapi 1688** on RapidAPI: https://rapidapi.com/open-trade-commerce-open-trade-commerce-default/api/otapi-1688
   - The free Basic plan gives 20 calls a day for testing; Pro is $25 a month for 900 calls a day.
2. In `.env`:
   ```
   PRODUCT_PROVIDER="otapi"
   RAPIDAPI_KEY="your-key"
   ```
3. Check the key and see how the data maps (this doesn't touch the DB):
   ```bash
   npm run api:test -- "handbag"
   npm run api:test -- 928951972217     # one product by 1688 offer id
   ```
4. Fill the category pages: `npm run sync` (2 pages per category, about 32 calls).
5. Clear the old sample data if you used mock mode: `DELETE FROM products; DELETE FROM search_cache;`

The mapping lives in `src/lib/products/otapi-provider.ts`. If a field looks wrong (price, weight, variants), compare it with the `api:test` output and adjust there. Nothing else in the app depends on the API format.

To add a different provider (TMAPI, the official 1688 API, …), create a class implementing `ProductProvider` in `src/lib/products/` and register it in `provider.ts`.

**Image search** sends the uploaded photo's URL to the API, so it only works once the site runs on a public domain (not on localhost). In mock mode it always returns samples.

## Infinite scroll and saving new products

Search and category pages load the next 40 products automatically as the customer scrolls:
- a page that's already saved comes from MySQL;
- a page that isn't is fetched from the API once and saved, so the next visitor gets it from the database.

A search for something new works the same way.

## Saving API quota (offline mode)

Set `PROVIDER_OFFLINE="1"` in `.env`, or leave `RAPIDAPI_KEY` empty, and the site never calls the API. It shows only products already saved in MySQL. Search and categories that were never fetched search the saved products instead. The admin dashboard shows whether the API is online. Use offline mode for demos and UI work, or when the API is down.

- A product saved only from search results shows with a single quantity row and a note that the variants will be confirmed.
- To show full colour/size options for a few products, run `npm run prefetch -- 4`, which costs 4 API calls.

## How the client runs orders

1. The customer places an order. Status: **Awaiting payment**.
2. The customer sends bKash/Nagad and submits the TrxID. Status: **Payment under review**.
3. Admin checks the bKash app and presses **Verify**. Status: **Paid**.
4. Admin opens the **China order sheet** and presses **Copy for WhatsApp** (or prints it) to send to the China team. Status: **Sent to China team**.
5. China team buys the goods (**Purchased**), receives them at the warehouse and sends the weight. Admin enters the weight, so the shipping charge is calculated. Status: **At China warehouse**.
6. **Shipped** → **Arrived in Bangladesh**. The customer now sees the amount due and can pay it by bKash, or pay cash on delivery (admin records it).
7. **Out for delivery** → **Delivered**.

Use **Needs attention** for out-of-stock or price-change cases (add a note), and **Cancelled** when needed.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / start |
| `npm run typecheck` | TypeScript check |
| `npm run db:generate` | Create a new SQL migration after editing `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations in `drizzle/` |
| `npm run db:seed` | Settings row, starter categories, admin user (safe to re-run) |
| `npm run db:studio` | Drizzle Studio (browse the DB) |
| `npm run sync [pages]` | Refresh category products from the API (run from cron) |
| `npm run api:test -- <keyword or id>` | Test the API key and data mapping |
| `npm run prefetch -- 4 [category-slug]` | Fetch full details (variants) for a few products, 1 API call each |
| `npm run demo:orders` / `-- clear` | Add / remove sample orders for a demo (no API calls) |

## Project layout

```
src/
  app/(store)/        storefront pages: home, category, search, product, cart, checkout, account, auth
  app/admin/          admin panel: dashboard, orders, order sheet, settings, categories
  app/api/            health check, image-search upload, uploaded-image serving
  actions/            server actions (auth, orders, admin) with zod validation
  components/         UI (server components unless marked "use client")
  db/schema.ts        all tables, indexes, types
  lib/products/       provider interface, mock + Otapi providers, cache service
  lib/pricing.ts      all price maths (shared by browser and server)
  lib/checkout.ts     server-side cart pricing
  lib/queries.ts      cached reads (settings, categories, search)
drizzle/              SQL migrations
scripts/              migrate, seed, sync, api-test
deploy/               nginx config
.claude/skills/       best-practice skills for AI coding agents (Vercel React/Next.js, PlanetScale MySQL)
```

## Not in the MVP yet

- Online card payments (SSLCommerz): the `ONLINE` payment method already exists in the schema; bKash/Nagad manual verification works now.
- SMS or WhatsApp notifications when the status changes.
- Password reset by OTP.
- Several client stores on one system (multi-tenant): add a `store_id` to orders, settings and categories.
- A JSON API for the Flutter app (the server actions and `lib/` functions are ready to wrap).
