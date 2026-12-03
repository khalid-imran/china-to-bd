// Database schema for the 1688 → Bangladesh import store (MySQL 8 / MariaDB 10.6+).
// Money in BDT is stored as whole taka (int). Money in CNY uses decimal(10,2).
import { relations, sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  datetime,
  decimal,
  index,
  int,
  json,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import type { ProductDetail } from "@/lib/products/types";

const createdAt = () =>
  datetime("created_at", { mode: "date", fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`);
const updatedAt = () =>
  datetime("updated_at", { mode: "date", fsp: 3 })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP(3)`)
    .$onUpdate(() => new Date());

// ─────────────────────────────────────────────────────────────
// Product cache (data that came from the 1688 API provider)
// ─────────────────────────────────────────────────────────────

/** One row per 1688 offer. Search results fill the summary columns;
 *  the product page adds `detail` (images, variants, SKUs, price tiers). */
export const products = mysqlTable(
  "products",
  {
    id: bigint("id", { mode: "number", unsigned: true }).primaryKey(), // 1688 offer id, e.g. 928951972217
    title: varchar("title", { length: 500 }).notNull(),
    titleOriginal: varchar("title_original", { length: 500 }),
    mainImage: varchar("main_image", { length: 600 }).notNull(),
    priceCny: decimal("price_cny", { precision: 10, scale: 2, mode: "number" }).notNull(),
    sold: int("sold").notNull().default(0),
    vendorId: varchar("vendor_id", { length: 128 }),
    vendorName: varchar("vendor_name", { length: 255 }),
    sourceUrl: varchar("source_url", { length: 600 }).notNull(),
    weightKg: decimal("weight_kg", { precision: 8, scale: 3, mode: "number" }),
    minOrderQty: int("min_order_qty").notNull().default(1),
    detail: json("detail").$type<ProductDetail>(),
    detailFetchedAt: datetime("detail_fetched_at", { mode: "date", fsp: 3 }),
    fetchedAt: datetime("fetched_at", { mode: "date", fsp: 3 }).notNull().default(sql`CURRENT_TIMESTAMP(3)`),
    updatedAt: updatedAt(),

    // ── Admin overrides (never touched by API refreshes) ──
    customTitle: varchar("custom_title", { length: 500 }), // shown instead of the API title
    fixedPriceBdt: int("fixed_price_bdt"), // sell every variant at this unit price
    markupPercent: decimal("markup_percent", { precision: 5, scale: 2, mode: "number" }), // instead of the store markup
    weightOverrideKg: decimal("weight_override_kg", { precision: 8, scale: 3, mode: "number" }),
    isHidden: boolean("is_hidden").notNull().default(false), // removed from the store
    isFeatured: boolean("is_featured").notNull().default(false), // shown in "Featured" on the home page

    // ── Price-change review ──
    // When a refresh finds a new 1688 price, the store keeps selling at heldPriceCny
    // (the last approved price) until the admin accepts the change.
    heldPriceCny: decimal("held_price_cny", { precision: 10, scale: 2, mode: "number" }),
    prevPriceCny: decimal("prev_price_cny", { precision: 10, scale: 2, mode: "number" }), // price before the change
    priceChangePending: boolean("price_change_pending").notNull().default(false),
    priceChangedAt: datetime("price_changed_at", { mode: "date", fsp: 3 }),
  },
  (t) => [
    index("products_updated_at_idx").on(t.updatedAt),
    index("products_featured_idx").on(t.isFeatured, t.updatedAt),
    index("products_price_change_idx").on(t.priceChangePending, t.priceChangedAt),
  ],
);

/** Cached search / category result pages: an ordered list of product ids. */
export const searchCache = mysqlTable(
  "search_cache",
  {
    key: varchar("key", { length: 64 }).primaryKey(), // sha1(query|page|pageSize)
    query: varchar("query", { length: 500 }).notNull(),
    page: int("page").notNull(),
    total: int("total").notNull(),
    productIds: json("product_ids").$type<number[]>().notNull(),
    expiresAt: datetime("expires_at", { mode: "date", fsp: 3 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("search_cache_expires_idx").on(t.expiresAt)],
);

export const categories = mysqlTable(
  "categories",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    slug: varchar("slug", { length: 120 }).notNull(),
    keyword: varchar("keyword", { length: 255 }).notNull(), // search keyword sent to the API
    icon: varchar("icon", { length: 16 }), // emoji shown in the sidebar
    sortOrder: int("sort_order").notNull().default(0),
    showOnHome: boolean("show_on_home").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => [
    uniqueIndex("categories_slug_uq").on(t.slug),
    index("categories_active_sort_idx").on(t.isActive, t.sortOrder),
  ],
);

/** Single-row store settings (id = 1). Edited in Admin → Settings. */
export const settings = mysqlTable("settings", {
  id: int("id").primaryKey().default(1),
  siteName: varchar("site_name", { length: 100 }).notNull().default("ImportBD"),
  tagline: varchar("tagline", { length: 200 }).notNull().default("China wholesale, delivered to your door"),
  cnyRate: decimal("cny_rate", { precision: 8, scale: 3, mode: "number" }).notNull().default(17.5), // 1 CNY = x BDT
  markupPercent: decimal("markup_percent", { precision: 5, scale: 2, mode: "number" }).notNull().default(10),
  airRatePerKg: int("air_rate_per_kg").notNull().default(750),
  airRateSpecialPerKg: int("air_rate_special_per_kg").notNull().default(1250), // electronics, cosmetics, branded
  seaRatePerKg: int("sea_rate_per_kg").notNull().default(170),
  seaRateSpecialPerKg: int("sea_rate_special_per_kg").notNull().default(400),
  seaMinKg: int("sea_min_kg").notNull().default(100),
  advancePercent: int("advance_percent").notNull().default(100), // % of product price paid at checkout
  minOrderBdt: int("min_order_bdt").notNull().default(0),
  bkashNumber: varchar("bkash_number", { length: 20 }).notNull().default(""),
  nagadNumber: varchar("nagad_number", { length: 20 }).notNull().default(""),
  phone: varchar("phone", { length: 30 }).notNull().default(""),
  whatsapp: varchar("whatsapp", { length: 30 }).notNull().default(""),
  email: varchar("email", { length: 120 }).notNull().default(""),
  addressBd: varchar("address_bd", { length: 300 }).notNull().default(""),
  addressCn: varchar("address_cn", { length: 300 }).notNull().default(""),
  shippingNotice: text("shipping_notice"),
  updatedAt: updatedAt(),
});

// ─────────────────────────────────────────────────────────────
// Users & orders
// ─────────────────────────────────────────────────────────────

export const ROLES = ["CUSTOMER", "ADMIN"] as const;
export const SHIPPING_METHODS = ["AIR", "SEA"] as const;
export const ORDER_STATUSES = [
  "PENDING_PAYMENT", // order placed, waiting for advance payment
  "PAYMENT_REVIEW", // customer submitted bKash/Nagad TrxID
  "PAID", // advance verified → ready to send to China team
  "SENT_TO_CHINA", // order sheet sent to China team
  "PURCHASED", // China team bought from supplier
  "CN_WAREHOUSE", // received at China warehouse, weighed
  "SHIPPED", // on the way to Bangladesh
  "BD_ARRIVED", // arrived in Bangladesh, shipping charge due
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "PROBLEM", // out of stock / price changed / needs customer action
  "CANCELLED",
] as const;
export const PAYMENT_METHODS = ["BKASH", "NAGAD", "CASH", "ONLINE"] as const;
export const PAYMENT_PURPOSES = ["ADVANCE", "DUE"] as const;
export const PAYMENT_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;

// Stored as short VARCHARs (not MySQL ENUMs) so adding a status never needs a table rebuild.
export type Role = (typeof ROLES)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentPurpose = (typeof PAYMENT_PURPOSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type ShippingMethod = (typeof SHIPPING_METHODS)[number];

export const users = mysqlTable(
  "users",
  {
    id: int("id").autoincrement().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    email: varchar("email", { length: 190 }),
    passwordHash: varchar("password_hash", { length: 100 }).notNull(),
    role: varchar("role", { length: 16 }).$type<Role>().notNull().default("CUSTOMER"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("users_phone_uq").on(t.phone)],
);

export const orders = mysqlTable(
  "orders",
  {
    id: int("id").autoincrement().primaryKey(),
    orderNo: varchar("order_no", { length: 24 }).notNull(),
    userId: int("user_id")
      .notNull()
      .references(() => users.id),
    status: varchar("status", { length: 20 }).$type<OrderStatus>().notNull().default("PENDING_PAYMENT"),
    shippingMethod: varchar("shipping_method", { length: 8 }).$type<ShippingMethod>().notNull().default("AIR"),
    shipRatePerKg: int("ship_rate_per_kg").notNull(), // snapshot at order time
    cnyRate: decimal("cny_rate", { precision: 8, scale: 3, mode: "number" }).notNull(), // snapshot
    markupPercent: decimal("markup_percent", { precision: 5, scale: 2, mode: "number" }).notNull(), // snapshot

    customerName: varchar("customer_name", { length: 120 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    district: varchar("district", { length: 60 }).notNull(),
    address: varchar("address", { length: 500 }).notNull(),
    note: varchar("note", { length: 500 }),

    productTotal: int("product_total").notNull(), // BDT
    advanceAmount: int("advance_amount").notNull(), // BDT to pay at checkout
    paidAmount: int("paid_amount").notNull().default(0), // sum of verified payments
    chinaLocalFee: int("china_local_fee").notNull().default(0), // China domestic delivery (BDT)
    weightKg: decimal("weight_kg", { precision: 8, scale: 3, mode: "number" }),
    shippingCharge: int("shipping_charge").notNull().default(0), // BDT, set when weighed
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("orders_order_no_uq").on(t.orderNo),
    index("orders_user_created_idx").on(t.userId, t.createdAt),
    index("orders_status_created_idx").on(t.status, t.createdAt),
    index("orders_created_idx").on(t.createdAt),
  ],
);

/** Frozen copy of what the customer bought, at the price they paid. */
export const orderItems = mysqlTable(
  "order_items",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: bigint("product_id", { mode: "number", unsigned: true }).notNull(),
    title: varchar("title", { length: 500 }).notNull(),
    image: varchar("image", { length: 600 }).notNull(),
    skuId: varchar("sku_id", { length: 64 }),
    skuLabel: varchar("sku_label", { length: 255 }).notNull().default(""),
    quantity: int("quantity").notNull(),
    unitCny: decimal("unit_cny", { precision: 10, scale: 2, mode: "number" }).notNull(),
    unitBdt: int("unit_bdt").notNull(),
    lineBdt: int("line_bdt").notNull(),
    sourceUrl: varchar("source_url", { length: 600 }).notNull(),
    vendorId: varchar("vendor_id", { length: 128 }),
    vendorName: varchar("vendor_name", { length: 255 }),
    weightKg: decimal("weight_kg", { precision: 8, scale: 3, mode: "number" }), // estimate, per unit
  },
  (t) => [index("order_items_order_idx").on(t.orderId), index("order_items_product_idx").on(t.productId)],
);

export const payments = mysqlTable(
  "payments",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    method: varchar("method", { length: 10 }).$type<PaymentMethod>().notNull(),
    purpose: varchar("purpose", { length: 10 }).$type<PaymentPurpose>().notNull(),
    amount: int("amount").notNull(),
    senderNumber: varchar("sender_number", { length: 20 }).notNull().default(""),
    trxId: varchar("trx_id", { length: 64 }).notNull(),
    status: varchar("status", { length: 10 }).$type<PaymentStatus>().notNull().default("PENDING"),
    createdAt: createdAt(),
    reviewedAt: datetime("reviewed_at", { mode: "date", fsp: 3 }),
  },
  (t) => [
    uniqueIndex("payments_method_trx_uq").on(t.method, t.trxId), // the same TrxID can't be used twice
    index("payments_order_idx").on(t.orderId),
    index("payments_status_created_idx").on(t.status, t.createdAt),
  ],
);

export const orderEvents = mysqlTable(
  "order_events",
  {
    id: int("id").autoincrement().primaryKey(),
    orderId: int("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 20 }).$type<OrderStatus>().notNull(),
    note: varchar("note", { length: 500 }),
    byAdmin: boolean("by_admin").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("order_events_order_created_idx").on(t.orderId, t.createdAt)],
);

// ─────────────────────────────────────────────────────────────
// Relations (for db.query.* relational reads)
// ─────────────────────────────────────────────────────────────

export const usersRelations = relations(users, ({ many }) => ({ orders: many(orders) }));
export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  items: many(orderItems),
  payments: many(payments),
  events: many(orderEvents),
}));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
export const paymentsRelations = relations(payments, ({ one }) => ({
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
}));
export const orderEventsRelations = relations(orderEvents, ({ one }) => ({
  order: one(orders, { fields: [orderEvents.orderId], references: [orders.id] }),
}));

export type Product = typeof products.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Settings = typeof settings.$inferSelect;
export type User = typeof users.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type OrderEvent = typeof orderEvents.$inferSelect;
