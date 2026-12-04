import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, ClockIcon } from "@/components/icons";
import { ProjectStatusActions } from "@/components/project-actions";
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
import { formatDate, teamMemberName } from "@/lib/team";

export const dynamic = "force-dynamic";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const db = await readDb();
  const project = db.projects.find((candidate) => candidate.id === id);
  if (!project) notFound();

  const client = db.clients.find((candidate) => candidate.id === project.clientId);
  const activities = db.activities
    .filter((activity) => activity.message.includes(project.name))
    .slice(0, 5);

  return (
    <>
      <Link
        href="/projects"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        data-testid="project-detail-back"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to projects
      </Link>

      <PageHeader
        eyebrow={client?.company ?? "Unassigned client"}
        title={project.name}
        description={project.description || "No description was added for this project."}
        actions={<ProjectStatusActions projectId={project.id} status={project.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="card-pad">
            <SectionHeading title="Project brief" description="What the team is delivering." />
            <p className="mt-4 text-sm leading-6 text-slate-600" data-testid="project-detail-description">
              {project.description || "No description was added for this project."}
            </p>
            <dl className="mt-6 grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Client</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900" data-testid="project-detail-client">
                  {client?.company ?? "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Status</dt>
                <dd className="mt-1">
                  <Badge tone={statusTone(project.status)} testId="project-detail-status">
                    {titleCase(project.status)}
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Created</dt>
                <dd className="mt-1 text-sm font-medium text-slate-900">{formatDate(project.createdAt)}</dd>
              </div>
            </dl>
          </Card>

          <Card className="card-pad">
            <SectionHeading title="Delivery team" description="People assigned to this engagement." />
            <div className="mt-4 grid gap-2 sm:grid-cols-2" data-testid="project-detail-team">
              {project.team.map((memberId) => {
                const name = teamMemberName(memberId);
                return (
                  <div key={memberId} className="flex items-center gap-3 rounded-xl border border-slate-100 px-3.5 py-3">
                    <Avatar name={name} />
                    <div>
                      <p className="text-sm font-medium text-slate-900">{name}</p>
                      <p className="text-xs text-slate-500">Delivery team</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="card-pad">
            <SectionHeading title="Client contact" />
            {client ? (
              <div className="mt-4 space-y-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{client.company}</p>
                  <p className="text-slate-500">{client.contactName}</p>
                </div>
                <p className="text-slate-600">{client.email}</p>
                <p className="text-slate-600">{client.phone}</p>
                <p className="text-slate-600">{client.country}</p>
                <Link
                  href={`/clients/${client.id}`}
                  className="btn btn-secondary btn-sm"
                  data-testid="project-detail-client-link"
                >
                  Open client
                </Link>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">No client is linked to this project.</p>
            )}
          </Card>

          <Card className="card-pad">
            <SectionHeading title="Recent activity" />
            {activities.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">No activity recorded for this project yet.</p>
            ) : (
              <ol className="mt-4 space-y-3.5">
                {activities.map((activity) => (
                  <li key={activity.id} className="flex gap-2.5">
                    <ClockIcon className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <div>
                      <p className="text-sm leading-5 text-slate-700">{activity.message}</p>
                      <p className="text-[11px] text-slate-400">{formatDate(activity.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
