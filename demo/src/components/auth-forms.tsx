"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

interface ApiError {
  error?: string;
  fields?: Record<string, string>;
}

export function LoginForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setFields({});

    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as ApiError;

      if (!response.ok) {
        setError(payload.error ?? "Unable to sign in.");
        setFields(payload.fields ?? {});
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">Welcome back</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Sign in to Orbit</h1>
      <p className="mt-2 text-sm text-slate-500">
        Use the seeded QA account or the account you created.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        {error ? (
          <div
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            role="alert"
            data-testid="login-error"
          >
            {error}
          </div>
        ) : null}

        <div>
          <label className="label" htmlFor="login-email">
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            className="input"
            placeholder="you@company.test"
            data-testid="login-email-input"
          />
          {fields.email ? (
            <p className="field-error" data-testid="login-email-error">
              {fields.email}
            </p>
          ) : null}
        </div>

        <div>
          <label className="label" htmlFor="login-password">
            Password
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="input"
            placeholder="••••••••"
            data-testid="login-password-input"
          />
          {fields.password ? (
            <p className="field-error" data-testid="login-password-error">
              {fields.password}
            </p>
          ) : null}
        </div>

        <button type="submit" disabled={pending} className="btn btn-primary w-full" data-testid="login-submit">
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>

      <p className="mt-6 text-sm text-slate-500">
        New here?{" "}
        <Link href="/signup" className="font-semibold text-indigo-600 hover:text-indigo-700" data-testid="login-signup-link">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function SignupForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setFields({});

    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          password: form.get("password"),
          confirmPassword: form.get("confirmPassword"),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as ApiError;

      if (!response.ok) {
        setError(payload.error ?? "Unable to create the account.");
        setFields(payload.fields ?? {});
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">Get started</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">Create your workspace</h1>
      <p className="mt-2 text-sm text-slate-500">A few details and you are in.</p>

      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        {error ? (
          <div
            className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            role="alert"
            data-testid="signup-error"
          >
            {error}
          </div>
        ) : null}

        <div>
          <label className="label" htmlFor="signup-name">
            Full name
          </label>
          <input
            id="signup-name"
            name="name"
            autoComplete="name"
            className="input"
            placeholder="Alex Morgan"
            data-testid="signup-name-input"
          />
          {fields.name ? (
            <p className="field-error" data-testid="signup-name-error">
              {fields.name}
            </p>
          ) : null}
        </div>

        <div>
          <label className="label" htmlFor="signup-email">
            Work email
          </label>
          <input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            className="input"
            placeholder="alex@company.test"
            data-testid="signup-email-input"
          />
          {fields.email ? (
            <p className="field-error" data-testid="signup-email-error">
              {fields.email}
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="signup-password">
              Password
            </label>
            <input
              id="signup-password"
              name="password"
              type="password"
              autoComplete="new-password"
              className="input"
              placeholder="8+ characters"
              data-testid="signup-password-input"
            />
            {fields.password ? (
              <p className="field-error" data-testid="signup-password-error">
                {fields.password}
              </p>
            ) : null}
          </div>
          <div>
            <label className="label" htmlFor="signup-confirm">
              Confirm
            </label>
            <input
              id="signup-confirm"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              className="input"
              placeholder="Repeat password"
              data-testid="signup-confirm-input"
            />
            {fields.confirmPassword ? (
              <p className="field-error" data-testid="signup-confirm-error">
                {fields.confirmPassword}
              </p>
            ) : null}
          </div>
        </div>

        <button type="submit" disabled={pending} className="btn btn-primary w-full" data-testid="signup-submit">
          {pending ? "Creating workspace…" : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-sm text-slate-500">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-indigo-600 hover:text-indigo-700" data-testid="signup-login-link">
          Sign in
        </Link>
      </p>
    </div>
  );
}
