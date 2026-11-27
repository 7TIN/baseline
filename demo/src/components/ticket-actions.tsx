"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon, ClockIcon } from "@/components/icons";
import type { TicketStatus } from "@/lib/db";

export function TicketStatusActions({ ticketId, status }: { ticketId: string; status: TicketStatus }) {
  const router = useRouter();
  const [pending, setPending] = useState<TicketStatus | null>(null);
  const [error, setError] = useState("");

  async function update(nextStatus: TicketStatus) {
    setPending(nextStatus);
    setError("");
    try {
      const response = await fetch(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setError(payload.error ?? "Unable to update the ticket.");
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
        {status === "open" ? (
          <button
            type="button"
            onClick={() => update("in_progress")}
            disabled={pending !== null}
            className="btn btn-secondary"
            data-testid="ticket-status-in_progress"
          >
            <ClockIcon className="h-4 w-4" />
            {pending === "in_progress" ? "Saving…" : "Start work"}
          </button>
        ) : null}

        {status !== "resolved" ? (
          <button
            type="button"
            onClick={() => update("resolved")}
            disabled={pending !== null}
            className="btn btn-primary"
            data-testid="ticket-status-resolved"
          >
            <CheckIcon className="h-4 w-4" />
            {pending === "resolved" ? "Saving…" : "Resolve"}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => update("open")}
            disabled={pending !== null}
            className="btn btn-secondary"
            data-testid="ticket-status-open"
          >
            {pending === "open" ? "Saving…" : "Reopen"}
          </button>
        )}
      </div>
      {error ? (
        <p className="text-xs font-medium text-red-600" data-testid="ticket-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
