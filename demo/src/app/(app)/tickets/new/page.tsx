import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "@/components/icons";
import { TicketForm } from "@/components/ticket-form";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { readDb } from "@/lib/db";

export const metadata: Metadata = { title: "New ticket" };

export default async function NewTicketPage() {
  await requireUser();
  const db = await readDb();
  const projects = [...db.projects]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((project) => ({ id: project.id, name: project.name }));

  return (
    <>
      <Link
        href="/tickets"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        data-testid="ticket-form-cancel"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to tickets
      </Link>

      <PageHeader
        eyebrow="New request"
        title="Open a ticket"
        description="Capture the issue, set a priority, and assign an owner."
      />

      <TicketForm projects={projects} />
    </>
  );
}
