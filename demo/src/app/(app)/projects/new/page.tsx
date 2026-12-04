import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "@/components/icons";
import { ProjectWizard } from "@/components/project-wizard";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { readDb } from "@/lib/db";

export const metadata: Metadata = { title: "New project" };

export default async function NewProjectPage() {
  await requireUser();
  const db = await readDb();
  const clients = [...db.clients]
    .filter((client) => client.status !== "archived")
    .sort((a, b) => a.company.localeCompare(b.company))
    .map((client) => ({ id: client.id, company: client.company, status: client.status }));

  return (
    <>
      <Link
        href="/projects"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        data-testid="project-wizard-cancel"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to projects
      </Link>

      <PageHeader
        eyebrow="New engagement"
        title="Create a project"
        description="Three quick steps: the basics, the delivery team, then a review."
      />

      <ProjectWizard clients={clients} />
    </>
  );
}
