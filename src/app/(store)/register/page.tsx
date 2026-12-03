import type { Metadata } from "next";
import { AuthForm } from "@/components/AuthForm";

export const metadata: Metadata = { title: "Create account", robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="mx-auto max-w-sm px-3 py-10">
      <div className="rounded-xl bg-white p-6 ring-1 ring-line">
        <h1 className="mb-4 text-xl font-bold">Create account</h1>
        <AuthForm mode="register" next={next || "/"} />
      </div>
    </div>
  );
}
