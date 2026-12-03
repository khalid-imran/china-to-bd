"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { orderEvents, orderItems, orders, payments, type PaymentMethod } from "@/db/schema";
import { getSession } from "@/lib/auth";
import { quoteCart, sanitizeCart, type Quote } from "@/lib/checkout";
import { normalizeBdPhone } from "@/lib/format";
import { advanceFor } from "@/lib/pricing";
import { getSettings } from "@/lib/queries";

/** Exact server prices for the checkout page (uses cached product data up to 6h old). */
export async function getQuote(cart: unknown): Promise<Quote> {
  const settings = await getSettings();
  return quoteCart(sanitizeCart(cart), settings, 6 * 60 * 60 * 1000);
}

const checkoutSchema = z.object({
  name: z.string().trim().min(2, "Enter the receiver's name").max(120),
  phone: z.string().trim(),
  district: z.string().trim().min(2, "Select a district").max(60),
  address: z.string().trim().min(8, "Enter the full delivery address").max(500),
  note: z.string().trim().max(500).optional(),
  shipping: z.enum(["AIR", "SEA"]),
});

export type PlaceOrderResult = { ok: true; orderNo: string } | { ok: false; error: string; quote?: Quote };

export async function placeOrder(cart: unknown, details: unknown): Promise<PlaceOrderResult> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Please sign in to place your order." };

  const parsed = checkoutSchema.safeParse(details);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const phone = normalizeBdPhone(parsed.data.phone);
  if (!phone) return { ok: false, error: "Enter a valid Bangladeshi mobile number." };

  const items = sanitizeCart(cart);
  if (!items.length) return { ok: false, error: "Your cart is empty." };

  // Network calls (price check against the API) happen BEFORE the DB transaction.
  const settings = await getSettings();
  const quote = await quoteCart(items, settings, 60 * 60 * 1000);
  if (quote.problems.length) return { ok: false, error: "Some items changed. Please review your cart.", quote };
  if (quote.productTotal < settings.minOrderBdt) {
    return { ok: false, error: `Minimum order is ৳${settings.minOrderBdt}.` };
  }

  const sea = parsed.data.shipping === "SEA";
  const shipRate = sea ? settings.seaRatePerKg : settings.airRatePerKg;
  const advance = advanceFor(quote.productTotal, settings.advancePercent);

  const orderNo = await db.transaction(async (tx) => {
    const [{ id }] = await tx
      .insert(orders)
      .values({
        orderNo: `TMP-${crypto.randomUUID().slice(0, 18)}`,
        userId: session.userId,
        shippingMethod: parsed.data.shipping,
        shipRatePerKg: shipRate,
        cnyRate: settings.cnyRate,
        markupPercent: settings.markupPercent,
        customerName: parsed.data.name,
        phone,
        district: parsed.data.district,
        address: parsed.data.address,
        note: parsed.data.note || null,
        productTotal: quote.productTotal,
        advanceAmount: advance,
        status: advance > 0 ? "PENDING_PAYMENT" : "PAID",
      })
      .$returningId();

    const no = `CB${new Date().toISOString().slice(2, 10).replace(/-/g, "")}${String(id).padStart(4, "0")}`;
    await tx.update(orders).set({ orderNo: no }).where(eq(orders.id, id));
    await tx.insert(orderItems).values(
      quote.lines.map((l) => ({
        orderId: id,
        productId: Number(l.productId),
        title: l.title.slice(0, 500),
        image: l.image.slice(0, 600),
        skuId: l.skuId ?? null,
        skuLabel: l.skuLabel.slice(0, 255),
        quantity: l.qty,
        unitCny: l.unitCny,
        unitBdt: l.unitBdt,
        lineBdt: l.lineBdt,
        sourceUrl: l.sourceUrl.slice(0, 600),
        vendorId: l.vendorId?.slice(0, 128) ?? null,
        vendorName: l.vendorName?.slice(0, 255) ?? null,
        weightKg: l.weightKg ?? null,
      })),
    );
    await tx.insert(orderEvents).values({ orderId: id, status: advance > 0 ? "PENDING_PAYMENT" : "PAID", note: "Order placed" });
    return no;
  });

  return { ok: true, orderNo };
}

const paymentSchema = z.object({
  orderNo: z.string().min(4).max(24),
  method: z.enum(["BKASH", "NAGAD"]),
  sender: z.string().trim(),
  trxId: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{8,20}$/, "Transaction ID looks wrong (8–20 letters/numbers)."),
});

export type PaymentFormState = { error?: string; ok?: boolean } | undefined;

export async function submitPayment(_prev: PaymentFormState, form: FormData): Promise<PaymentFormState> {
  const session = await getSession();
  if (!session) return { error: "Please sign in again." };
  const parsed = paymentSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const sender = normalizeBdPhone(parsed.data.sender);
  if (!sender) return { error: "Enter the number you sent the money from." };

  const [order] = await db
    .select()
    .from(orders)
    .where(and(eq(orders.orderNo, parsed.data.orderNo), eq(orders.userId, session.userId)))
    .limit(1);
  if (!order) return { error: "Order not found." };
  if (order.status === "CANCELLED") return { error: "This order is cancelled." };

  const due = order.productTotal + order.chinaLocalFee + order.shippingCharge - order.paidAmount;
  const pendingAdvance = order.paidAmount < order.advanceAmount;
  const amount = pendingAdvance ? order.advanceAmount - order.paidAmount : due;
  if (amount <= 0) return { error: "Nothing to pay right now." };

  const [pending] = await db
    .select({ id: payments.id })
    .from(payments)
    .where(and(eq(payments.orderId, order.id), eq(payments.status, "PENDING")))
    .limit(1);
  if (pending) return { error: "You already submitted a payment. We are checking it." };

  try {
    await db.transaction(async (tx) => {
      await tx.insert(payments).values({
        orderId: order.id,
        method: parsed.data.method as PaymentMethod,
        purpose: pendingAdvance ? "ADVANCE" : "DUE",
        amount,
        senderNumber: sender,
        trxId: parsed.data.trxId,
      });
      if (order.status === "PENDING_PAYMENT") {
        await tx.update(orders).set({ status: "PAYMENT_REVIEW" }).where(eq(orders.id, order.id));
        await tx.insert(orderEvents).values({
          orderId: order.id,
          status: "PAYMENT_REVIEW",
          note: `${parsed.data.method} ৳${amount} · TrxID ${parsed.data.trxId}`,
        });
      }
    });
  } catch (err) {
    const e = err as { code?: string; cause?: { code?: string } };
    if (e.code === "ER_DUP_ENTRY" || e.cause?.code === "ER_DUP_ENTRY") {
      return { error: "This Transaction ID was already used." };
    }
    throw err;
  }

  revalidatePath(`/account/orders/${order.orderNo}`);
  return { ok: true };
}

/** Customer can cancel only before paying. */
export async function cancelOrder(orderNo: string) {
  const session = await getSession();
  if (!session) return;
  const [order] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(eq(orders.orderNo, orderNo), eq(orders.userId, session.userId), inArray(orders.status, ["PENDING_PAYMENT"])),
    )
    .limit(1);
  if (!order) return;
  await db.transaction(async (tx) => {
    await tx.update(orders).set({ status: "CANCELLED" }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ orderId: order.id, status: "CANCELLED", note: "Cancelled by customer" });
  });
  revalidatePath(`/account/orders/${orderNo}`);
}
