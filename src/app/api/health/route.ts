import { sql } from "drizzle-orm";
import { db } from "@/db";

export const dynamic = "force-dynamic";

/** For uptime checks: GET /api/health → {"ok":true} */
export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true, provider: process.env.PRODUCT_PROVIDER || "mock" });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
