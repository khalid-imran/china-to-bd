"use client";

import { useActionState } from "react";
import type { AdminState } from "@/actions/admin";

/** Small wrapper so server-component pages can use server actions with inline success/error messages. */
export function ActionForm({
  action,
  children,
  submitLabel,
  className = "space-y-3",
  confirm,
}: {
  action: (prev: AdminState, form: FormData) => Promise<AdminState>;
  children: React.ReactNode;
  submitLabel: string;
  className?: string;
  confirm?: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
          {pending ? "Saving…" : submitLabel}
        </button>
        {state?.error ? <span className="text-sm text-red-600">{state.error}</span> : null}
        {state?.ok ? <span className="text-sm text-emerald-700">✓ {state.ok}</span> : null}
      </div>
    </form>
  );
}
