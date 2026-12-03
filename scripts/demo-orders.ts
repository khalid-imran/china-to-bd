// Fill the admin panel with realistic sample orders for a demo — uses products already saved
// in the database, makes NO API calls. Every demo order has a note starting with "DEMO".
// Usage:  npm run demo:orders           (add demo orders)
//         npm run demo:orders -- clear  (remove all demo orders)
import "dotenv/config";
import bcrypt from "bcryptjs";
import { desc, eq, like } from "drizzle-orm";
import { db } from "@/db";
import { orderEvents, orderItems, orders, payments, products, settings, users, type OrderStatus } from "@/db/schema";
import { cleanTitle } from "@/lib/format";
import { advanceFor, shippingChargeFor, toBdt } from "@/lib/pricing";

const CUSTOMERS = [
  ["Rahim Uddin", "01811000001", "Dhaka", "House 12, Road 5, Dhanmondi"],
  ["Nusrat Jahan", "01811000002", "Chattogram", "Flat 3B, GEC Circle"],
  ["Sabbir Hossain", "01811000003", "Jashore", "Rail Road, Jashore Sadar"],
  ["Farhana Akter", "01811000004", "Sylhet", "Zindabazar, Sylhet"],
  ["Tanvir Ahmed", "01811000005", "Khulna", "KDA Avenue, Khulna"],
] as const;

// status, shipping, weight (kg) or null, payment situation
const PLAN: [OrderStatus, "AIR" | "SEA", number | null, "pending" | "paid" | "none" | "full"][] = [
  ["PAYMENT_REVIEW", "AIR", null, "pending"],
  ["PAYMENT_REVIEW", "AIR", null, "pending"],
  ["PAID", "AIR", null, "paid"],
  ["SENT_TO_CHINA", "SEA", null, "paid"],
  ["CN_WAREHOUSE", "AIR", 2.4, "paid"],
  ["BD_ARRIVED", "AIR", 1.6, "paid"],
  ["DELIVERED", "AIR", 0.9, "full"],
  ["PENDING_PAYMENT", "AIR", null, "none"],
];

const FLOW: OrderStatus[] = ["PENDING_PAYMENT", "PAID", "SENT_TO_CHINA", "PURCHASED", "CN_WAREHOUSE", "SHIPPED", "BD_ARRIVED", "OUT_FOR_DELIVERY", "DELIVERED"];

async function clear() {
  const demo = await db.select({ id: orders.id }).from(orders).where(like(orders.note, "DEMO%"));
  for (const o of demo) await db.delete(orders).where(eq(orders.id, o.id)); // items/payments/events cascade
  console.log(`✔ Removed ${demo.length} demo orders`);
}

async function main() {
  if (process.argv[2] === "clear") return clear();

  const [s] = await db.select().from(settings).where(eq(settings.id, 1)).limit(1);
  if (!s) throw new Error("Run npm run db:seed first.");
  const pool = await db
    .select({ id: products.id, title: products.title, mainImage: products.mainImage, priceCny: products.priceCny, sourceUrl: products.sourceUrl, vendorId: products.vendorId, vendorName: products.vendorName, weightKg: products.weightKg })
    .from(products)
    .orderBy(desc(products.updatedAt))
    .limit(60);
  if (pool.length < 3) throw new Error("No products saved yet — open the site once (or run npm run sync) first.");

  const pwd = await bcrypt.hash("demo12345", 10);
  const userIds: number[] = [];
  for (const [name, phone] of CUSTOMERS) {
    const [u] = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
    if (u) userIds.push(u.id);
    else userIds.push((await db.insert(users).values({ name, phone, passwordHash: pwd }).$returningId())[0].id);
  }

  let trx = Date.now() % 100000;
  for (const [i, [status, ship, weight, pay]] of PLAN.entries()) {
    const ci = i % CUSTOMERS.length;
    const [name, phone, district, address] = CUSTOMERS[ci];
    const picks = [pool[(i * 7) % pool.length], pool[(i * 7 + 3) % pool.length]].slice(0, 1 + (i % 2));
    const lines = picks.map((p, k) => {
      const qty = [2, 5, 1, 3, 10][(i + k) % 5];
      const unitBdt = toBdt(p.priceCny, s);
      return { p, qty, unitBdt, lineBdt: unitBdt * qty };
    });
    const productTotal = lines.reduce((a, l) => a + l.lineBdt, 0);
    const advance = advanceFor(productTotal, s.advancePercent);
    const rate = ship === "AIR" ? s.airRatePerKg : s.seaRatePerKg;
    const shippingCharge = weight ? shippingChargeFor(weight, rate) : 0;
    const chinaLocalFee = weight ? 60 : 0;
    const paidAmount = pay === "paid" ? advance : pay === "full" ? productTotal + shippingCharge + chinaLocalFee : 0;
    const created = new Date(Date.now() - (PLAN.length - i) * 26 * 60 * 60 * 1000);

    const id = await db.transaction(async (tx) => {
      const [{ id }] = await tx
        .insert(orders)
        .values({
          orderNo: `TMP-${crypto.randomUUID().slice(0, 18)}`,
          userId: userIds[ci],
          status,
          shippingMethod: ship,
          shipRatePerKg: rate,
          cnyRate: s.cnyRate,
          markupPercent: s.markupPercent,
          customerName: name,
          phone,
          district,
          address,
          note: "DEMO order",
          productTotal,
          advanceAmount: advance,
          paidAmount,
          chinaLocalFee,
          weightKg: weight,
          shippingCharge,
          createdAt: created,
        })
        .$returningId();
      await tx
        .update(orders)
        .set({ orderNo: `CB${created.toISOString().slice(2, 10).replace(/-/g, "")}${String(id).padStart(4, "0")}` })
        .where(eq(orders.id, id));
      await tx.insert(orderItems).values(
        lines.map(({ p, qty, unitBdt, lineBdt }) => ({
          orderId: id,
          productId: p.id,
          title: (cleanTitle(p.title) || p.title).slice(0, 500),
          image: p.mainImage,
          skuLabel: "",
          quantity: qty,
          unitCny: p.priceCny,
          unitBdt,
          lineBdt,
          sourceUrl: p.sourceUrl,
          vendorId: p.vendorId,
          vendorName: p.vendorName,
          weightKg: p.weightKg,
        })),
      );
      if (pay !== "none") {
        await tx.insert(payments).values({
          orderId: id,
          method: "BKASH",
          purpose: "ADVANCE",
          amount: advance,
          senderNumber: phone,
          trxId: `DEMO${String(trx++).padStart(8, "0")}`,
          status: pay === "pending" ? "PENDING" : "VERIFIED",
          reviewedAt: pay === "pending" ? null : created,
        });
      }
      // Timeline events up to the current status
      const upto = status === "PAYMENT_REVIEW" ? 0 : FLOW.indexOf(status);
      const events = FLOW.slice(0, upto + 1).map((st, k) => ({
        orderId: id,
        status: st,
        note: k === 0 ? "Order placed" : st === "CN_WAREHOUSE" && weight ? `Weighed ${weight} kg` : null,
        byAdmin: k > 0,
        createdAt: new Date(created.getTime() + k * 3 * 60 * 60 * 1000),
      }));
      if (status === "PAYMENT_REVIEW") events.push({ orderId: id, status, note: `BKASH ৳${advance}`, byAdmin: false, createdAt: new Date(created.getTime() + 600_000) });
      await tx.insert(orderEvents).values(events);
      return id;
    });
    console.log(`✔ Order ${id} · ${status} · ${name}`);
  }
  console.log("\nDone. Demo customers can sign in with their phone (e.g. 01811000001) and password demo12345.");
  console.log("Remove later with: npm run demo:orders -- clear");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✖", err.message);
    process.exit(1);
  });
