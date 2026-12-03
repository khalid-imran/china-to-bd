# Project notes for AI coding agents

1688 → Bangladesh import store. Next.js 15 App Router + React 19 + TypeScript, Tailwind 4, Drizzle ORM on MySQL 8 / MariaDB. See README.md for features and setup and DEPLOY.md for the VPS.

## Skills in this repo
- `.claude/skills/vercel-react-best-practices`: apply when writing or reviewing React/Next.js code.
- `.claude/skills/mysql`: apply when changing the schema, queries or indexes.

## Rules for this codebase
- **Server Components by default.** Add `"use client"` only to interactive leaves (cart, variant picker, forms). Pass only the fields the client needs.
- **Never trust browser prices.** All money maths lives in `src/lib/pricing.ts`. Checkout re-prices on the server (`src/lib/checkout.ts`).
- **Money:** BDT is stored as an integer (whole taka). CNY is `decimal(10,2)` read with `mode: "number"`.
- **Products come only through `src/lib/products/service.ts`** (MySQL cache first, provider second). Pages use the cached wrappers in `src/lib/queries.ts`. Don't call a provider directly from a page.
- **The provider format stays in the provider.** Map API responses to the types in `src/lib/products/types.ts`.
- **DB portability:** no Drizzle relational `db.query.*` reads (they use LATERAL joins, which MariaDB lacks). Use `src/lib/orders.ts`-style parallel selects.
- **Timestamps are UTC.** The pool sets `time_zone = '+00:00'` on every connection. Display in Asia/Dhaka via `formatDate`.
- **Statuses are VARCHAR plus a TS union** (`ORDER_STATUSES` in `src/db/schema.ts`), not MySQL ENUM. Adding a status means editing the array and `src/lib/order-status.ts`.
- **Schema changes:** edit `src/db/schema.ts`, run `npm run db:generate`, commit the new file in `drizzle/`, then run `npm run db:migrate`.
- **Network calls (API) never happen inside a DB transaction.**
- **Server actions:** validate with zod. Admin actions start with `await requireAdmin()`. After mutations call `revalidatePath` / `revalidateTag` (`TAGS` in `src/lib/queries.ts`).
- **Lists:** keyset pagination (`id < cursor`), never OFFSET, on growing tables.
- Before finishing: `npm run typecheck` and `npm run build`.

## Git
- Commit author: Ridwanul Hafiz <ridwanul.hafiz@gmail.com>
- No AI-assistant attribution or co-author lines in commit messages.
- Keep personal run/launcher scripts out of git (see .gitignore).
