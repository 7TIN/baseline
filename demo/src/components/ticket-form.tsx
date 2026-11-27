"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon } from "@/components/icons";
import { Card, Field } from "@/components/ui";
import { TEAM_NAMES, TICKET_CATEGORIES } from "@/lib/team";

interface ProjectOption {
  id: string;
  name: string;
}

export function TicketForm({ projects }: { projects: ProjectOption[] }) {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("normal");
  const [category, setCategory] = useState("Bug");
  const [assignee, setAssignee] = useState(TEAM_NAMES[0] ?? "");
  const [projectId, setProjectId] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setGeneralError("");

    const nextErrors: Record<string, string> = {};
    if (subject.trim().length < 5) nextErrors.subject = "Use at least 5 characters.";
    if (description.trim().length < 10) {
      nextErrors.description = "Describe the issue in at least 10 characters.";
    }
    if (!TEAM_NAMES.includes(assignee)) nextErrors.assignee = "Choose an assignee.";
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setPending(true);
    try {
      const response = await fetch("/api/tickets", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subject, description, priority, category, assignee, projectId }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fields?: Record<string, string>;
        ticket?: { id: string };
      };

      if (!response.ok || !payload.ticket) {
        setGeneralError(payload.error ?? "Unable to open the ticket.");
        setErrors(payload.fields ?? {});
        return;
      }

      router.push(`/tickets/${payload.ticket.id}`);
      router.refresh();
    } catch {
      setGeneralError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mx-auto max-w-2xl overflow-hidden">
      <form onSubmit={submit} noValidate>
        <div className="card-pad space-y-5">
          {generalError ? (
            <div
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
              role="alert"
              data-testid="ticket-create-error"
            >
              {generalError}
            </div>
          ) : null}

          <Field label="Subject" htmlFor="ticket-subject" error={errors.subject}>
            <input
              id="ticket-subject"
              className="input"
              value={subject}
              onChange={(event) => {
                setSubject(event.target.value);
                setErrors((current) => ({ ...current, subject: "" }));
              }}
              placeholder="Checkout button does nothing"
              data-testid="ticket-subject-input"
            />
          </Field>

          <Field
            label="Description"
            htmlFor="ticket-description"
            error={errors.description}
            hint="What happened, and what did you expect?"
          >
            <textarea
              id="ticket-description"
              className="input min-h-32 resize-y"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value);
                setErrors((current) => ({ ...current, description: "" }));
              }}
              placeholder="Steps to reproduce, expected result, actual result…"
              data-testid="ticket-description-input"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Priority" htmlFor="ticket-priority" error={errors.priority}>
              <select
                id="ticket-priority"
                className="input"
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                data-testid="ticket-priority-select"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </Field>

            <Field label="Category" htmlFor="ticket-category" error={errors.category}>
              <select
                id="ticket-category"
                className="input"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                data-testid="ticket-category-select"
              >
                {TICKET_CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Assignee" htmlFor="ticket-assignee" error={errors.assignee}>
              <select
                id="ticket-assignee"
                className="input"
                value={assignee}
                onChange={(event) => setAssignee(event.target.value)}
                data-testid="ticket-assignee-select"
              >
                {TEAM_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Project" htmlFor="ticket-project" hint="Optional." error={errors.projectId}>
              <select
                id="ticket-project"
                className="input"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                data-testid="ticket-project-select"
              >
                <option value="">No project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-100 bg-slate-50/50 px-5 py-4 sm:px-6">
          <button type="submit" disabled={pending} className="btn btn-primary" data-testid="ticket-create-button">
            {pending ? "Opening…" : "Open ticket"}
            {pending ? null : <CheckIcon className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </Card>
  );
}
