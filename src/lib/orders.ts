// Order + its items/events/payments, loaded with plain indexed queries in parallel.
// (Avoids LATERAL joins so it runs on both MySQL 8 and MariaDB.)
import { asc, eq, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { orderEvents, orderItems, orders, payments, users } from "@/db/schema";

export async function loadOrder(where: SQL, opts: { withUser?: boolean } = {}) {
  const [order] = await db.select().from(orders).where(where).limit(1);
  if (!order) return null;
  const [items, events, pays, user] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.id)),
    db.select().from(orderEvents).where(eq(orderEvents.orderId, order.id)).orderBy(asc(orderEvents.id)),
    db.select().from(payments).where(eq(payments.orderId, order.id)).orderBy(asc(payments.id)),
    opts.withUser
      ? db.select({ name: users.name, phone: users.phone }).from(users).where(eq(users.id, order.userId)).limit(1)
      : Promise.resolve([]),
  ]);
  return { ...order, items, events, payments: pays, user: user[0] ?? { name: "", phone: "" } };
}
