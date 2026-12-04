import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, ArrowRightIcon, PlusIcon } from "@/components/icons";
import { ClientStatusActions } from "@/components/client-actions";
import {
  Avatar,
  Badge,
  Card,
  PageHeader,
  SectionHeading,
  statusTone,
  titleCase,
} from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { formatDate } from "@/lib/team";

export const dynamic = "force-dynamic";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const db = await readDb();
  const client = db.clients.find((candidate) => candidate.id === id);
  if (!client) notFound();

  const projects = db.projects.filter((project) => project.clientId === client.id);
  const openTickets = db.tickets.filter(
    (ticket) =>
      ticket.status !== "resolved" && projects.some((project) => project.id === ticket.projectId),
  );

  return (
    <>
      <Link
        href="/clients"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        data-testid="client-detail-back"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to clients
      </Link>

      <PageHeader
        eyebrow="Client account"
        title={client.company}
        description={`${client.contactName} · ${client.country}`}
        actions={<ClientStatusActions clientId={client.id} status={client.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="card-pad">
            <SectionHeading title="Account overview" description="The relationship at a glance." />
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Avatar name={client.contactName} />
              <div>
                <p className="text-sm font-semibold text-slate-900" data-testid="client-detail-contact">
                  {client.contactName}
                </p>
                <p className="text-sm text-slate-500" data-testid="client-detail-email">
                  {client.email}
                </p>
              </div>
              <Badge tone={statusTone(client.status)} testId="client-detail-status">
                {titleCase(client.status)}
              </Badge>
            </div>

            <dl className="mt-6 grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Phone</dt>
                <dd className="mt-1 text-sm text-slate-800" data-testid="client-detail-phone">
                  {client.phone || "Not provided"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Country</dt>
                <dd className="mt-1 text-sm text-slate-800" data-testid="client-detail-country">
                  {client.country}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Client since</dt>
                <dd className="mt-1 text-sm text-slate-800">{formatDate(client.createdAt)}</dd>
              </div>
            </dl>
          </Card>

          <Card className="card-pad">
            <SectionHeading
              title="Projects"
              description="Engagements for this account."
              actions={
                <Link href="/projects/new" className="btn btn-secondary btn-sm" data-testid="client-new-project">
                  <PlusIcon className="h-3.5 w-3.5" /> New project
                </Link>
              }
            />
            {projects.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                No projects for this client yet. Create one to get delivery started.
              </p>
            ) : (
              <div className="mt-4 space-y-2" data-testid="client-detail-projects">
                {projects.map((project) => (
                  <Link
                    key={project.id}
                    href={`/projects/${project.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3.5 py-3 transition-colors hover:border-indigo-100 hover:bg-indigo-50/30"
                  >
                    <span>
                      <span className="block text-sm font-medium text-slate-900">{project.name}</span>
                      <span className="block text-xs text-slate-500">{project.team.length} teammates</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Badge tone={statusTone(project.status)}>{titleCase(project.status)}</Badge>
                      <ArrowRightIcon className="h-4 w-4 text-slate-400" />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="card-pad">
            <SectionHeading title="Support" description="Open work tied to this client." />
            <p className="mt-4 text-3xl font-semibold text-slate-900">{openTickets.length}</p>
            <p className="text-sm text-slate-500">open tickets across projects</p>
            <Link href="/tickets" className="btn btn-secondary btn-sm mt-4" data-testid="client-detail-tickets">
              View tickets
            </Link>
          </Card>

          <Card className="card-pad">
            <SectionHeading title="Account notes" />
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {client.company} is a {client.status} account in the {client.country} region. The main
              point of contact is {client.contactName}.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
