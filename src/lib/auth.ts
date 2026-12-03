import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { db } from "@/db";
import { users, type Role } from "@/db/schema";

const COOKIE = "sid";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export interface Session {
  userId: number;
  name: string;
  role: Role;
}

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to a random string of at least 32 characters.");
  return new TextEncoder().encode(s);
}

export async function createSession(user: { id: number; name: string; role: Role }) {
  const token = await new SignJWT({ name: user.name, role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

/** Current user from the signed cookie (de-duplicated per request). */
export const getSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return { userId: Number(payload.sub), name: String(payload.name ?? ""), role: (payload.role as Role) ?? "CUSTOMER" };
  } catch {
    return null;
  }
});

export async function requireUser(next = "/account/orders"): Promise<Session> {
  const s = await getSession();
  if (!s) redirect(`/login?next=${encodeURIComponent(next)}`);
  return s;
}

/** Admin check hits the DB so a removed admin loses access immediately. */
export const requireAdmin = cache(async (): Promise<Session> => {
  const s = await getSession();
  if (!s) redirect("/login?next=/admin");
  const [u] = await db.select({ role: users.role }).from(users).where(eq(users.id, s.userId)).limit(1);
  if (u?.role !== "ADMIN") redirect("/");
  return s;
});
