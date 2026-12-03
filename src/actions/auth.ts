"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { users } from "@/db/schema";
import { createSession, destroySession } from "@/lib/auth";
import { normalizeBdPhone } from "@/lib/format";

export type FormState = { error?: string; ok?: boolean; message?: string } | undefined;

const safeNext = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/";
};

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  phone: z.string().trim(),
  password: z.string().min(6, "Password must be at least 6 characters").max(100),
});

export async function register(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const phone = normalizeBdPhone(parsed.data.phone);
  if (!phone) return { error: "Enter a valid Bangladeshi mobile number (01XXXXXXXXX)." };

  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.phone, phone)).limit(1);
  if (exists) return { error: "An account with this number already exists. Please sign in." };

  const passwordHash = await bcrypt.hash(parsed.data.password, 10);
  const [{ id }] = await db.insert(users).values({ name: parsed.data.name, phone, passwordHash }).$returningId();
  await createSession({ id, name: parsed.data.name, role: "CUSTOMER" });
  redirect(safeNext(form.get("next")));
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const phone = normalizeBdPhone(String(form.get("phone") ?? ""));
  const password = String(form.get("password") ?? "");
  if (!phone || !password) return { error: "Enter your mobile number and password." };

  const [user] = await db.select().from(users).where(eq(users.phone, phone)).limit(1);
  // Same message for unknown number and wrong password (don't reveal which accounts exist).
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return { error: "Wrong mobile number or password." };

  await createSession({ id: user.id, name: user.name, role: user.role });
  const next = safeNext(form.get("next"));
  redirect(user.role === "ADMIN" && next === "/" ? "/admin" : next);
}

export async function logout() {
  await destroySession();
  redirect("/");
}
