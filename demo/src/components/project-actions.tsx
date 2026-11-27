"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon, ClockIcon, SparkIcon } from "@/components/icons";
import { cn } from "@/components/ui";
import type { ProjectStatus } from "@/lib/db";

interface Action {
  status: ProjectStatus;
  label: string;
  testId: string;
  className: string;
  icon: "play" | "pause" | "check";
}

export function ProjectStatusActions({ projectId, status }: { projectId: string; status: ProjectStatus }) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState("");

  const actions: Action[] = [];
  if (status !== "active") {
    actions.push({
      status: "active",
      label: status === "planning" ? "Start project" : "Resume project",
      testId: "project-status-active",
      className: "btn-primary",
      icon: "play",
    });
  }
  if (status === "active") {
    actions.push({
      status: "on_hold",
      label: "Put on hold",
      testId: "project-status-on_hold",
      className: "btn-secondary",
      icon: "pause",
    });
  }
  if (status !== "completed") {
    actions.push({
      status: "completed",
      label: "Mark complete",
      testId: "project-status-completed",
      className: "btn-secondary",
      icon: "check",
    });
  }

  async function update(nextStatus: ProjectStatus) {
    setPending(nextStatus);
    setError("");
    try {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setError(payload.error ?? "Unable to update the project.");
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
        {actions.map((action) => (
          <button
            key={action.status}
            type="button"
            className={cn("btn", action.className)}
            onClick={() => update(action.status)}
            disabled={pending !== null}
            data-testid={action.testId}
          >
            {action.icon === "play" ? <SparkIcon className="h-4 w-4" /> : null}
            {action.icon === "pause" ? <ClockIcon className="h-4 w-4" /> : null}
            {action.icon === "check" ? <CheckIcon className="h-4 w-4" /> : null}
            {pending === action.status ? "Saving…" : action.label}
          </button>
        ))}
      </div>
      {error ? (
        <p className="text-xs font-medium text-red-600" data-testid="project-status-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
