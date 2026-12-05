import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth-forms";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/");
  return (
    <>
      <LoginForm />
      <p className="mt-4 text-center text-sm text-slate-500" data-testid="login-help-text">
        Use your work email to continue.
      </p>
    </>
  );
}
