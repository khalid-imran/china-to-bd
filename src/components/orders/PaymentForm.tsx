"use client";

import { useActionState } from "react";
import { submitPayment, type PaymentFormState } from "@/actions/orders";
import { bdt } from "@/lib/format";

export function PaymentForm({
  orderNo,
  amount,
  bkash,
  nagad,
}: {
  orderNo: string;
  amount: number;
  bkash: string;
  nagad: string;
}) {
  const [state, action, pending] = useActionState<PaymentFormState, FormData>(submitPayment, undefined);
  if (state?.ok) {
    return <p className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">✓ Payment submitted. We will verify it shortly and update your order.</p>;
  }
  const input = "mt-1 w-full rounded-md border border-line px-3 py-2 text-sm outline-none focus:border-brand";
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="orderNo" value={orderNo} />
      <div className="rounded-lg bg-brand-soft p-3 text-sm">
        <p>
          Send <b className="text-brand">{bdt(amount)}</b> with <b>Send Money</b> to:
        </p>
        <ul className="mt-1 space-y-0.5">
          {bkash ? (
            <li>
              bKash: <b className="tracking-wide">{bkash}</b>
            </li>
          ) : null}
          {nagad ? (
            <li>
              Nagad: <b className="tracking-wide">{nagad}</b>
            </li>
          ) : null}
          {!bkash && !nagad ? <li className="text-red-700">Payment numbers are not set yet — please contact us.</li> : null}
        </ul>
        <p className="mt-1 text-xs text-muted">Then enter the Transaction ID (TrxID) from the SMS below.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          Method
          <select name="method" className={input} defaultValue={bkash ? "BKASH" : "NAGAD"}>
            {bkash ? <option value="BKASH">bKash</option> : null}
            {nagad ? <option value="NAGAD">Nagad</option> : null}
          </select>
        </label>
        <label className="text-sm">
          Your number
          <input name="sender" required inputMode="tel" placeholder="01XXXXXXXXX" className={input} />
        </label>
        <label className="text-sm">
          Transaction ID
          <input name="trxId" required placeholder="e.g. 9A7B6C5D4E" className={`${input} uppercase`} />
        </label>
      </div>
      {state?.error ? <p className="rounded-md bg-red-50 p-2.5 text-sm text-red-700">{state.error}</p> : null}
      <button disabled={pending} className="rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-dark disabled:opacity-50">
        {pending ? "Submitting…" : "Submit payment"}
      </button>
    </form>
  );
}
