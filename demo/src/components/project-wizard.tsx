"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon } from "@/components/icons";
import { Card, Field, WizardSteps, cn } from "@/components/ui";
import { TEAM_MEMBERS, teamMemberName } from "@/lib/team";

interface ClientOption {
  id: string;
  company: string;
  status: string;
}

const STEPS = ["Basics", "Team", "Review"];

export function ProjectWizard({ clients }: { clients: ClientOption[] }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [clientId, setClientId] = useState(clients[0]?.id ?? "");
  const [description, setDescription] = useState("");
  const [team, setTeam] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState("");
  const [pending, setPending] = useState(false);

  const selectedClient = clients.find((client) => client.id === clientId);

  function toggleMember(id: string) {
    setTeam((current) =>
      current.includes(id) ? current.filter((member) => member !== id) : [...current, id],
    );
    setErrors((current) => ({ ...current, team: "" }));
  }

  function validateBasics() {
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 3) nextErrors.name = "Use at least 3 characters.";
    if (!clientId) nextErrors.clientId = "Choose a client.";
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function goNext() {
    setGeneralError("");
    if (step === 0 && !validateBasics()) return;
    if (step === 1 && team.length === 0) {
      setErrors({ team: "Pick at least one teammate." });
      return;
    }
    setErrors({});
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  }

  function goBack() {
    setGeneralError("");
    setErrors({});
    setStep((current) => Math.max(current - 1, 0));
  }

  async function createProject() {
    setPending(true);
    setGeneralError("");
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, clientId, description, team }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fields?: Record<string, string>;
        project?: { id: string };
      };

      if (!response.ok || !payload.project) {
        setGeneralError(payload.error ?? "Unable to create the project.");
        setErrors(payload.fields ?? {});
        if (payload.fields?.team) setStep(1);
        if (payload.fields?.name || payload.fields?.clientId) setStep(0);
        return;
      }

      router.push(`/projects/${payload.project.id}`);
      router.refresh();
    } catch {
      setGeneralError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mx-auto max-w-2xl overflow-hidden">
      <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-4 sm:px-6">
        <WizardSteps steps={STEPS} current={step} />
        <p className="mt-3 text-xs font-medium text-slate-500" data-testid="project-wizard-step">
          Step {step + 1} of {STEPS.length} · {STEPS[step]}
        </p>
      </div>

      <div className="card-pad">
        {generalError ? (
          <div
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            role="alert"
            data-testid="project-create-error"
          >
            {generalError}
          </div>
        ) : null}

        {step === 0 ? (
          <div className="space-y-5" data-testid="project-step-basics">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Project basics</h2>
              <p className="mt-1 text-sm text-slate-500">
                Name the engagement and choose the client it belongs to.
              </p>
            </div>

            <Field label="Project name" htmlFor="project-name" error={errors.name}>
              <input
                id="project-name"
                className="input"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setErrors((current) => ({ ...current, name: "" }));
                }}
                placeholder="Atlas website relaunch"
                data-testid="project-name-input"
              />
            </Field>

            <Field
              label="Client"
              htmlFor="project-client"
              error={errors.clientId}
              hint={clients.length === 0 ? "You need a client before creating a project." : undefined}
            >
              {clients.length === 0 ? (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-800">
                  No clients in the workspace yet.{" "}
                  <Link
                    href="/clients/new"
                    className="font-semibold underline underline-offset-2"
                    data-testid="project-wizard-add-client"
                  >
                    Onboard a client first
                  </Link>
                  .
                </div>
              ) : (
                <select
                  id="project-client"
                  className="input"
                  value={clientId}
                  onChange={(event) => {
                    setClientId(event.target.value);
                    setErrors((current) => ({ ...current, clientId: "" }));
                  }}
                  data-testid="project-client-select"
                >
                  <option value="">Select a client…</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.company}
                    </option>
                  ))}
                </select>
              )}
            </Field>

            <Field
              label="Description"
              htmlFor="project-description"
              hint="Optional. A sentence about the outcome."
            >
              <textarea
                id="project-description"
                className="input min-h-24 resize-y"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What are we shipping, and why?"
                data-testid="project-description-input"
              />
            </Field>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-5" data-testid="project-step-team">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Assign the team</h2>
              <p className="mt-1 text-sm text-slate-500">
                Pick at least one person who will do the work.
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {TEAM_MEMBERS.map((member) => {
                const selected = team.includes(member.id);
                return (
                  <label
                    key={member.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors",
                      selected
                        ? "border-indigo-300 bg-indigo-50/60"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 accent-indigo-600"
                      checked={selected}
                      onChange={() => toggleMember(member.id)}
                      data-testid={`team-member-${member.id}`}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-900">{member.name}</span>
                      <span className="block text-xs text-slate-500">{member.role}</span>
                    </span>
                  </label>
                );
              })}
            </div>

            {errors.team ? (
              <p className="field-error" data-testid="project-team-error">
                {errors.team}
              </p>
            ) : null}
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5" data-testid="project-step-review">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Review and create</h2>
              <p className="mt-1 text-sm text-slate-500">
                The project starts in Planning so you can schedule kickoff.
              </p>
            </div>

            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              <div className="flex gap-4 px-4 py-3.5">
                <dt className="w-24 shrink-0 text-sm text-slate-500">Name</dt>
                <dd className="text-sm font-medium text-slate-900" data-testid="project-review-name">
                  {name}
                </dd>
              </div>
              <div className="flex gap-4 px-4 py-3.5">
                <dt className="w-24 shrink-0 text-sm text-slate-500">Client</dt>
                <dd className="text-sm font-medium text-slate-900" data-testid="project-review-client">
                  {selectedClient?.company ?? "—"}
                </dd>
              </div>
              <div className="flex gap-4 px-4 py-3.5">
                <dt className="w-24 shrink-0 text-sm text-slate-500">Team</dt>
                <dd className="text-sm font-medium text-slate-900" data-testid="project-review-team">
                  {team.map(teamMemberName).join(", ")}
                </dd>
              </div>
              <div className="flex gap-4 px-4 py-3.5">
                <dt className="w-24 shrink-0 text-sm text-slate-500">Description</dt>
                <dd className="text-sm text-slate-700" data-testid="project-review-description">
                  {description || "No description"}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-4 sm:px-6">
        <button
          type="button"
          onClick={step === 0 ? undefined : goBack}
          disabled={step === 0}
          className={cn("btn btn-secondary", step === 0 && "invisible")}
          data-testid="project-wizard-back"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back
        </button>

        {step < STEPS.length - 1 ? (
          <button type="button" onClick={goNext} className="btn btn-primary" data-testid="project-wizard-next">
            Continue
            <ArrowRightIcon className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={createProject}
            disabled={pending}
            className="btn btn-primary"
            data-testid="project-create-button"
          >
            {pending ? "Creating…" : "Create project"}
            {pending ? null : <CheckIcon className="h-4 w-4" />}
          </button>
        )}
      </div>
    </Card>
  );
}
