"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { categories, orderEvents, orders, payments, products, settings, ORDER_STATUSES } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { shippingChargeFor } from "@/lib/pricing";
import { isOffline, offlineReason } from "@/lib/products/provider";
import { refreshProduct, searchProducts } from "@/lib/products/service";
import { TAGS } from "@/lib/queries";

export type AdminState = { error?: string; ok?: string } | undefined;

const orderPath = (id: number) => `/admin/orders/${id}`;

// ── orders ──────────────────────────────────────────────────

const statusSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
});

export async function updateOrderStatus(_prev: AdminState, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const parsed = statusSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { orderId, status, note } = parsed.data;
  await db.transaction(async (tx) => {
    await tx.update(orders).set({ status }).where(eq(orders.id, orderId));
    await tx.insert(orderEvents).values({ orderId, status, note: note || null, byAdmin: true });
  });
  revalidatePath(orderPath(orderId));
  return { ok: "Status updated" };
}

const weightSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  weightKg: z.coerce.number().min(0).max(100000),
  ratePerKg: z.coerce.number().int().min(0).max(100000),
  chinaLocalFee: z.coerce.number().int().min(0).max(10_000_000),
});

/** Enter the real weight (from the China warehouse) → shipping charge is calculated. */
export async function setWeightAndFees(_prev: AdminState, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const parsed = weightSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { orderId, weightKg, ratePerKg, chinaLocalFee } = parsed.data;
  const shippingCharge = shippingChargeFor(weightKg, ratePerKg);
  await db.transaction(async (tx) => {
    await tx.update(orders).set({ weightKg, shipRatePerKg: ratePerKg, shippingCharge, chinaLocalFee }).where(eq(orders.id, orderId));
    const [o] = await tx.select({ status: orders.status }).from(orders).where(eq(orders.id, orderId));
    await tx.insert(orderEvents).values({
      orderId,
      status: o.status,
      note: `Weight ${weightKg} kg × ৳${ratePerKg} = ৳${shippingCharge}; China local ৳${chinaLocalFee}`,
      byAdmin: true,
    });
  });
  revalidatePath(orderPath(orderId));
  return { ok: `Shipping charge set to ৳${shippingCharge}` };
}

/** Approve or reject a bKash/Nagad payment the customer submitted. */
export async function reviewPayment(paymentId: number, approve: boolean) {
  await requireAdmin();
  const orderId = await db.transaction(async (tx) => {
    const [p] = await tx.select().from(payments).where(eq(payments.id, paymentId)).for("update");
    if (!p || p.status !== "PENDING") return p?.orderId;
    await tx
      .update(payments)
      .set({ status: approve ? "VERIFIED" : "REJECTED", reviewedAt: new Date() })
      .where(eq(payments.id, paymentId));

    const [o] = await tx.select().from(orders).where(eq(orders.id, p.orderId)).for("update");
    if (approve) {
      const paid = o.paidAmount + p.amount;
      const becomesPaid = ["PENDING_PAYMENT", "PAYMENT_REVIEW"].includes(o.status) && paid >= o.advanceAmount;
      await tx
        .update(orders)
        .set({ paidAmount: sql`${orders.paidAmount} + ${p.amount}`, ...(becomesPaid ? { status: "PAID" as const } : {}) })
        .where(eq(orders.id, o.id));
      await tx.insert(orderEvents).values({
        orderId: o.id,
        status: becomesPaid ? "PAID" : o.status,
        note: `Payment ৳${p.amount} verified (${p.method} ${p.trxId})`,
        byAdmin: true,
      });
    } else {
      const [otherPending] = await tx
        .select({ id: payments.id })
        .from(payments)
        .where(and(eq(payments.orderId, o.id), eq(payments.status, "PENDING"), ne(payments.id, p.id)))
        .limit(1);
      const back = o.status === "PAYMENT_REVIEW" && !otherPending;
      if (back) await tx.update(orders).set({ status: "PENDING_PAYMENT" }).where(eq(orders.id, o.id));
      await tx.insert(orderEvents).values({
        orderId: o.id,
        status: back ? "PENDING_PAYMENT" : o.status,
        note: `Payment ৳${p.amount} rejected (${p.method} ${p.trxId}). Please check and pay again.`,
        byAdmin: true,
      });
    }
    return o.id;
  });
  if (orderId) revalidatePath(orderPath(orderId));
  revalidatePath("/admin");
}

const cashSchema = z.object({
  orderId: z.coerce.number().int().positive(),
  amount: z.coerce.number().int().positive().max(10_000_000),
  note: z.string().trim().max(100).optional(),
});

/** Record cash collected on delivery (or any manual payment). */
export async function recordCashPayment(_prev: AdminState, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const parsed = cashSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { orderId, amount, note } = parsed.data;
  await db.transaction(async (tx) => {
    const [o] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    await tx.insert(payments).values({
      orderId,
      method: "CASH",
      purpose: o.paidAmount >= o.advanceAmount ? "DUE" : "ADVANCE",
      amount,
      trxId: `CASH-${orderId}-${Date.now()}`,
      status: "VERIFIED",
      reviewedAt: new Date(),
    });
    await tx.update(orders).set({ paidAmount: sql`${orders.paidAmount} + ${amount}` }).where(eq(orders.id, orderId));
    await tx.insert(orderEvents).values({ orderId, status: o.status, note: `Cash ৳${amount} received${note ? ` — ${note}` : ""}`, byAdmin: true });
  });
  revalidatePath(orderPath(orderId));
  return { ok: "Payment recorded" };
}

// ── settings ────────────────────────────────────────────────

const money = z.coerce.number().int().min(0).max(1_000_000);
const settingsSchema = z.object({
  siteName: z.string().trim().min(2).max(100),
  tagline: z.string().trim().max(200),
  cnyRate: z.coerce.number().positive().max(1000),
  markupPercent: z.coerce.number().min(0).max(500),
  airRatePerKg: money,
  airRateSpecialPerKg: money,
  seaRatePerKg: money,
  seaRateSpecialPerKg: money,
  seaMinKg: money,
  advancePercent: z.coerce.number().int().min(0).max(100),
  minOrderBdt: money,
  bkashNumber: z.string().trim().max(20),
  nagadNumber: z.string().trim().max(20),
  phone: z.string().trim().max(30),
  whatsapp: z.string().trim().max(30),
  email: z.string().trim().max(120),
  addressBd: z.string().trim().max(300),
  addressCn: z.string().trim().max(300),
  shippingNotice: z.string().trim().max(2000),
});

export async function saveSettings(_prev: AdminState, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: `${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}` };
  await db
    .insert(settings)
    .values({ id: 1, ...parsed.data })
    .onDuplicateKeyUpdate({ set: parsed.data });
  revalidateTag(TAGS.settings);
  revalidatePath("/", "layout");
  return { ok: "Settings saved. The site uses the new values immediately." };
}

// ── categories ──────────────────────────────────────────────

const categorySchema = z.object({
  id: z.coerce.number().int().optional(),
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().max(120).optional(),
  keyword: z.string().trim().min(2).max(255),
  icon: z.string().trim().max(16).optional(),
  sortOrder: z.coerce.number().int().min(0).max(100000),
  showOnHome: z.string().optional(),
  isActive: z.string().optional(),
});

export async function saveCategory(_prev: AdminState, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const parsed = categorySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const values = {
    name: d.name,
    slug: slugify(d.slug || d.name),
    keyword: d.keyword,
    icon: d.icon || null,
    sortOrder: d.sortOrder,
    showOnHome: d.showOnHome === "on",
    isActive: d.isActive === "on",
  };
  try {
    if (d.id) await db.update(categories).set(values).where(eq(categories.id, d.id));
    else await db.insert(categories).values(values);
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    if (e.code === "ER_DUP_ENTRY" || e.cause?.code === "ER_DUP_ENTRY") return { error: "That slug is already used." };
    throw err;
  }
  revalidateTag(TAGS.categories);
  revalidatePath("/", "layout");
  return { ok: d.id ? "Category updated" : "Category added" };
}

/** Pull fresh products for a category from the API now (instead of waiting for the cron sync). */
export async function refreshCategory(id: number) {
  await requireAdmin();
  const [c] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  if (!c) return;
  await searchProducts({ keyword: c.keyword }, 1, { force: true });
  revalidateTag(TAGS.search);
}

// ── products (admin overrides) ──────────────────────────────

const blankToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const productSchema = z.object({
  id: z.coerce.number().int().positive(),
  customTitle: z.preprocess(blankToNull, z.string().trim().max(500).nullable()),
  fixedPriceBdt: z.preprocess(blankToNull, z.coerce.number().int().min(1).max(10_000_000).nullable()),
  markupPercent: z.preprocess(blankToNull, z.coerce.number().min(0).max(500).nullable()),
  weightOverrideKg: z.preprocess(blankToNull, z.coerce.number().min(0).max(10000).nullable()),
  isHidden: z.string().optional(),
  isFeatured: z.string().optional(),
});

function refreshProductPages(id: number) {
  revalidateTag(TAGS.products);
  revalidateTag(TAGS.search);
  revalidatePath(`/product/${id}`);
  revalidatePath("/admin/products");
  revalidatePath("/");
}

/** Save the admin's changes for one product. API refreshes never overwrite these fields. */
export async function saveProduct(_prev: AdminState, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const parsed = productSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: `${parsed.error.issues[0].path.join(".")}: ${parsed.error.issues[0].message}` };
  const d = parsed.data;
  await db
    .update(products)
    .set({
      customTitle: d.customTitle,
      fixedPriceBdt: d.fixedPriceBdt,
      markupPercent: d.markupPercent,
      weightOverrideKg: d.weightOverrideKg,
      isHidden: d.isHidden === "on",
      isFeatured: d.isFeatured === "on",
    })
    .where(eq(products.id, d.id));
  refreshProductPages(d.id);
  return { ok: "Saved. The store shows the change now." };
}

/** Quick toggle from the products list. */
export async function setProductFlag(id: number, field: "isHidden" | "isFeatured", value: boolean) {
  await requireAdmin();
  await db.update(products).set({ [field]: value }).where(eq(products.id, id));
  refreshProductPages(id);
}

/** Remove all admin changes for a product (back to API data + store markup). */
export async function resetProduct(id: number) {
  await requireAdmin();
  await db
    .update(products)
    .set({ customTitle: null, fixedPriceBdt: null, markupPercent: null, weightOverrideKg: null })
    .where(eq(products.id, id));
  refreshProductPages(id);
}

/** Download the latest price/variants for one product now (1 API call). */
export async function refreshProductNow(_prev: AdminState, form: FormData): Promise<AdminState> {
  await requireAdmin();
  const id = Number(form.get("id"));
  if (!Number.isInteger(id) || id <= 0) return { error: "Bad product id" };
  if (isOffline()) return { error: `Can't refresh: ${offlineReason()}. The saved data is still used.` };
  try {
    const d = await refreshProduct(String(id));
    refreshProductPages(id);
    return d ? { ok: "Updated from 1688." } : { error: "This product no longer exists on 1688." };
  } catch (err) {
    return { error: `API error: ${(err as Error).message}` };
  }
}

// ── price-change review ─────────────────────────────────────

/** Use the new 1688 price from now on. */
export async function acceptPriceChange(id: number) {
  await requireAdmin();
  await db
    .update(products)
    .set({ heldPriceCny: null, prevPriceCny: null, priceChangePending: false })
    .where(eq(products.id, id));
  refreshProductPages(id);
  revalidatePath("/admin/price-changes");
}

/** Keep selling at the old (approved) price. Asked again only if 1688 changes the price again. */
export async function keepOldPrice(id: number) {
  await requireAdmin();
  await db.update(products).set({ priceChangePending: false }).where(eq(products.id, id));
  refreshProductPages(id);
  revalidatePath("/admin/price-changes");
}

export async function acceptAllPriceChanges() {
  await requireAdmin();
  await db
    .update(products)
    .set({ heldPriceCny: null, prevPriceCny: null, priceChangePending: false })
    .where(eq(products.priceChangePending, true));
  revalidateTag(TAGS.products);
  revalidateTag(TAGS.search);
  revalidatePath("/", "layout");
}
