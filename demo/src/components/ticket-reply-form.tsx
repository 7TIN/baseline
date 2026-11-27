"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function TicketReplyForm({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (body.trim().length < 2) {
      setError("Write a short reply first.");
      return;
    }

    setPending(true);
    try {
      const response = await fetch(`/api/tickets/${ticketId}/replies`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setError(payload.error ?? "Unable to add the reply.");
        return;
      }
      setBody("");
      router.refresh();
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-5" noValidate>
      <label className="label" htmlFor="ticket-reply">
        Add a reply
      </label>
      <textarea
        id="ticket-reply"
        className="input min-h-24 resize-y"
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
          setError("");
        }}
        placeholder="Share an update with the team…"
        data-testid="ticket-reply-input"
      />
      {error ? (
        <p className="field-error" data-testid="ticket-reply-error">
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={pending} data-testid="ticket-reply-button">
          {pending ? "Sending…" : "Send reply"}
        </button>
      </div>
    </form>
  );
}
