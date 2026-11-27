import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "@/components/icons";
import { ClientWizard } from "@/components/client-wizard";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Onboard client" };

export default async function NewClientPage() {
  await requireUser();

  return (
    <>
      <Link
        href="/clients"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        data-testid="client-wizard-cancel"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to clients
      </Link>

      <PageHeader
        eyebrow="New relationship"
        title="Onboard a client"
        description="Two steps: the company, then the person the team will work with."
      />

      <ClientWizard />
    </>
  );
}
