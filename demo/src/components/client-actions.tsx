"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon, ClockIcon } from "@/components/icons";
import { cn } from "@/components/ui";
import type { ClientStatus } from "@/lib/db";

export function ClientStatusActions({ clientId, status }: { clientId: string; status: ClientStatus }) {
  const router = useRouter();
  const [pending, setPending] = useState<ClientStatus | null>(null);
  const [error, setError] = useState("");

  async function update(nextStatus: ClientStatus) {
    setPending(nextStatus);
    setError("");
    try {
      const response = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setError(payload.error ?? "Unable to update the client.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {status !== "active" ? (
          <button
            type="button"
            onClick={() => update("active")}
            disabled={pending !== null}
            className={cn("btn", status === "archived" ? "btn-secondary" : "btn-primary")}
            data-testid="client-activate-button"
          >
            {pending === "active" ? <ClockIcon className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />}
            {pending === "active" ? "Saving…" : status === "archived" ? "Reactivate client" : "Activate client"}
          </button>
        ) : null}

        {status !== "archived" ? (
          <button
            type="button"
            onClick={() => update("archived")}
            disabled={pending !== null}
            className="btn btn-secondary"
            data-testid="client-archive-button"
          >
            {pending === "archived" ? "Saving…" : "Archive"}
          </button>
        ) : null}
      </div>
      {error ? (
        <p className="text-xs font-medium text-red-600" data-testid="client-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
