"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeftIcon, CheckIcon } from "@/components/icons";
import { Card, Field, WizardSteps, cn } from "@/components/ui";
import { COUNTRIES } from "@/lib/team";

const STEPS = ["Company", "Contact"];

export function ClientWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [company, setCompany] = useState("");
  const [country, setCountry] = useState("United States");
  const [contactName, setContactName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [generalError, setGeneralError] = useState("");
  const [pending, setPending] = useState(false);

  function validateCompany() {
    const nextErrors: Record<string, string> = {};
    if (company.trim().length < 2) nextErrors.company = "Use at least 2 characters.";
    if (!COUNTRIES.includes(country)) nextErrors.country = "Choose a country.";
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function validateContact() {
    const nextErrors: Record<string, string> = {};
    if (contactName.trim().length < 2) nextErrors.contactName = "Enter the main contact.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid email address.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function goNext() {
    setGeneralError("");
    if (!validateCompany()) return;
    setErrors({});
    setStep(1);
  }

  function goBack() {
    setGeneralError("");
    setErrors({});
    setStep(0);
  }

  async function createClient() {
    if (!validateContact()) return;
    setPending(true);
    setGeneralError("");
    try {
      const response = await fetch("/api/clients", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ company, contactName, email, phone, country }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        fields?: Record<string, string>;
        client?: { id: string };
      };

      if (!response.ok || !payload.client) {
        setGeneralError(payload.error ?? "Unable to onboard the client.");
        setErrors(payload.fields ?? {});
        if (payload.fields?.company || payload.fields?.country) setStep(0);
        return;
      }

      router.push(`/clients/${payload.client.id}`);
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
        <p className="mt-3 text-xs font-medium text-slate-500" data-testid="client-wizard-step">
          Step {step + 1} of {STEPS.length} · {STEPS[step]}
        </p>
      </div>

      <div className="card-pad">
        {generalError ? (
          <div
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
            role="alert"
            data-testid="client-create-error"
          >
            {generalError}
          </div>
        ) : null}

        {step === 0 ? (
          <div className="space-y-5" data-testid="client-step-company">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Company details</h2>
              <p className="mt-1 text-sm text-slate-500">
                Start with the account you are onboarding.
              </p>
            </div>

            <Field label="Company" htmlFor="client-company" error={errors.company}>
              <input
                id="client-company"
                className="input"
                value={company}
                onChange={(event) => {
                  setCompany(event.target.value);
                  setErrors((current) => ({ ...current, company: "" }));
                }}
                placeholder="Northwind Trading"
                data-testid="client-company-input"
              />
            </Field>

            <Field label="Country" htmlFor="client-country" error={errors.country}>
              <select
                id="client-country"
                className="input"
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                data-testid="client-country-select"
              >
                {COUNTRIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        ) : (
          <div className="space-y-5" data-testid="client-step-contact">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">Main contact</h2>
              <p className="mt-1 text-sm text-slate-500">
                Who should the delivery team talk to at {company || "this company"}?
              </p>
            </div>

            <Field label="Contact name" htmlFor="client-name" error={errors.contactName}>
              <input
                id="client-name"
                className="input"
                value={contactName}
                onChange={(event) => {
                  setContactName(event.target.value);
                  setErrors((current) => ({ ...current, contactName: "" }));
                }}
                placeholder="Robin Park"
                data-testid="client-name-input"
              />
            </Field>

            <Field label="Email" htmlFor="client-email" error={errors.email}>
              <input
                id="client-email"
                type="email"
                className="input"
                value={email}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setErrors((current) => ({ ...current, email: "" }));
                }}
                placeholder="robin@northwind.test"
                data-testid="client-email-input"
              />
            </Field>

            <Field label="Phone" htmlFor="client-phone" hint="Optional.">
              <input
                id="client-phone"
                className="input"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+1 555 010 2030"
                data-testid="client-phone-input"
              />
            </Field>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-5 py-4 sm:px-6">
        <button
          type="button"
          onClick={goBack}
          disabled={step === 0}
          className={cn("btn btn-secondary", step === 0 && "invisible")}
          data-testid="client-wizard-back"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Back
        </button>

        {step === 0 ? (
          <button type="button" onClick={goNext} className="btn btn-primary" data-testid="client-wizard-next">
            Continue
          </button>
        ) : (
          <button
            type="button"
            onClick={createClient}
            disabled={pending}
            className="btn btn-primary"
            data-testid="client-create-button"
          >
            {pending ? "Onboarding…" : "Onboard client"}
            {pending ? null : <CheckIcon className="h-4 w-4" />}
          </button>
        )}
      </div>
    </Card>
  );
}
