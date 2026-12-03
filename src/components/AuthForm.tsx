"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, register, type FormState } from "@/actions/auth";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "login" ? login : register, undefined);
  const input = "mt-1 w-full rounded-md border border-line px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15";
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="next" value={next} />
      {mode === "register" ? (
        <label className="block text-sm">
          Full name
          <input name="name" required autoComplete="name" className={input} />
        </label>
      ) : null}
      <label className="block text-sm">
        Mobile number
        <input name="phone" required inputMode="tel" placeholder="01XXXXXXXXX" autoComplete="tel" className={input} />
      </label>
      <label className="block text-sm">
        Password
        <input
          name="password"
          type="password"
          required
          minLength={6}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          className={input}
        />
      </label>
      {state?.error ? <p className="rounded-md bg-red-50 p-2.5 text-sm text-red-700">{state.error}</p> : null}
      <button disabled={pending} className="w-full rounded-md bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
        {pending ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
      </button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            New here?{" "}
            <Link href={`/register?next=${encodeURIComponent(next)}`} className="font-medium text-brand">
              Create an account
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-medium text-brand">
              Sign in
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
