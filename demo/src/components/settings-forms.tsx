"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon } from "@/components/icons";
import { Card, SectionHeading } from "@/components/ui";
import type { NotificationPrefs } from "@/lib/db";

function Success({ testId, children }: { testId: string; children: React.ReactNode }) {
  return (
    <div
      className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-700"
      role="status"
      data-testid={testId}
    >
      <CheckIcon className="h-4 w-4" />
      {children}
    </div>
  );
}

function ErrorBox({ testId, children }: { testId: string; children: React.ReactNode }) {
  return (
    <div
      className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
      role="alert"
      data-testid={testId}
    >
      {children}
    </div>
  );
}

export function ProfileForm({ name: initialName, email: initialEmail }: { name: string; email: string }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError("");
    setFields({});
    try {
      const response = await fetch("/api/settings/profile", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fields?: Record<string, string>;
      };
      if (!response.ok) {
        setError(payload.error ?? "Unable to save the profile.");
        setFields(payload.fields ?? {});
        return;
      }
      setSaved(true);
      window.dispatchEvent(
        new CustomEvent("orbit:user-updated", { detail: { name, email } }),
      );
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="card-pad">
      <SectionHeading title="Profile" description="How you appear across the workspace." />
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        {error ? <ErrorBox testId="settings-profile-error">{error}</ErrorBox> : null}
        {saved ? <Success testId="settings-profile-success">Profile saved.</Success> : null}

        <div>
          <label className="label" htmlFor="settings-name">
            Full name
          </label>
          <input
            id="settings-name"
            className="input"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setSaved(false);
            }}
            data-testid="settings-name-input"
          />
          {fields.name ? (
            <p className="field-error" data-testid="settings-name-error">
              {fields.name}
            </p>
          ) : null}
        </div>

        <div>
          <label className="label" htmlFor="settings-email">
            Email
          </label>
          <input
            id="settings-email"
            type="email"
            className="input"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setSaved(false);
            }}
            data-testid="settings-email-input"
          />
          {fields.email ? (
            <p className="field-error" data-testid="settings-email-error">
              {fields.email}
            </p>
          ) : null}
        </div>

        <button type="submit" className="btn btn-primary" disabled={pending} data-testid="settings-profile-save">
          {pending ? "Saving…" : "Save profile"}
        </button>
      </form>
    </Card>
  );
}

export function NotificationForm({ notifications }: { notifications: NotificationPrefs }) {
  const [prefs, setPrefs] = useState(notifications);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  function toggle(key: keyof NotificationPrefs) {
    setPrefs((current) => ({ ...current, [key]: !current[key] }));
    setSaved(false);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError("");
    try {
      const response = await fetch("/api/settings/notifications", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(prefs),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setError(payload.error ?? "Unable to save notification settings.");
        return;
      }
      setSaved(true);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  const rows: Array<{ key: keyof NotificationPrefs; title: string; description: string; testId: string }> = [
    {
      key: "productUpdates",
      title: "Product updates",
      description: "Occasional notes about new Orbit features.",
      testId: "notif-product-updates",
    },
    {
      key: "weeklyDigest",
      title: "Weekly digest",
      description: "A Monday summary of projects and tickets.",
      testId: "notif-weekly-digest",
    },
    {
      key: "ticketAlerts",
      title: "Ticket alerts",
      description: "Email when a high-priority ticket is opened.",
      testId: "notif-ticket-alerts",
    },
  ];

  return (
    <Card className="card-pad">
      <SectionHeading title="Notifications" description="Choose what lands in your inbox." />
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        {error ? <ErrorBox testId="settings-notifications-error">{error}</ErrorBox> : null}
        {saved ? <Success testId="settings-notifications-success">Notification settings saved.</Success> : null}

        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
          {rows.map((row) => (
            <label key={row.key} className="flex cursor-pointer items-start gap-3 px-4 py-3.5">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-indigo-600"
                checked={prefs[row.key]}
                onChange={() => toggle(row.key)}
                data-testid={row.testId}
              />
              <span>
                <span className="block text-sm font-medium text-slate-900">{row.title}</span>
                <span className="block text-xs text-slate-500">{row.description}</span>
              </span>
            </label>
          ))}
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={pending}
          data-testid="settings-notifications-save"
        >
          {pending ? "Saving…" : "Save notifications"}
        </button>
      </form>
    </Card>
  );
}

export function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setSaved(false);
    setError("");
    setFields({});
    try {
      const response = await fetch("/api/settings/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fields?: Record<string, string>;
      };
      if (!response.ok) {
        setError(payload.error ?? "Unable to change the password.");
        setFields(payload.fields ?? {});
        return;
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSaved(true);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="card-pad">
      <SectionHeading title="Password" description="Use at least 8 characters." />
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        {error ? <ErrorBox testId="settings-password-error">{error}</ErrorBox> : null}
        {saved ? <Success testId="settings-password-success">Password changed.</Success> : null}

        <div>
          <label className="label" htmlFor="settings-current-password">
            Current password
          </label>
          <input
            id="settings-current-password"
            type="password"
            autoComplete="current-password"
            className="input"
            value={currentPassword}
            onChange={(event) => {
              setCurrentPassword(event.target.value);
              setSaved(false);
            }}
            data-testid="settings-current-password"
          />
          {fields.currentPassword ? (
            <p className="field-error" data-testid="settings-current-password-error">
              {fields.currentPassword}
            </p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="settings-new-password">
              New password
            </label>
            <input
              id="settings-new-password"
              type="password"
              autoComplete="new-password"
              className="input"
              value={newPassword}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setSaved(false);
              }}
              data-testid="settings-new-password"
            />
            {fields.newPassword ? (
              <p className="field-error" data-testid="settings-new-password-error">
                {fields.newPassword}
              </p>
            ) : null}
          </div>
          <div>
            <label className="label" htmlFor="settings-confirm-password">
              Confirm
            </label>
            <input
              id="settings-confirm-password"
              type="password"
              autoComplete="new-password"
              className="input"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setSaved(false);
              }}
              data-testid="settings-confirm-password"
            />
            {fields.confirmPassword ? (
              <p className="field-error" data-testid="settings-confirm-password-error">
                {fields.confirmPassword}
              </p>
            ) : null}
          </div>
        </div>

        <button type="submit" className="btn btn-primary" disabled={pending} data-testid="settings-password-save">
          {pending ? "Updating…" : "Change password"}
        </button>
      </form>
    </Card>
  );
}
