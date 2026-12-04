import Link from "next/link";
import {
  ArrowRightIcon,
  ClockIcon,
  PlusIcon,
  SparkIcon,
} from "@/components/icons";
import {
  Avatar,
  Badge,
  Card,
  PageHeader,
  SectionHeading,
  StatCard,
  statusTone,
  titleCase,
} from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { formatDate, TEAM_MEMBERS } from "@/lib/team";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser();
  const db = await readDb();

  const activeProjects = db.projects.filter(
    (project) => project.status === "active" || project.status === "planning",
  );
  const openTickets = db.tickets.filter((ticket) => ticket.status !== "resolved");
  const activeClients = db.clients.filter((client) => client.status === "active");
  const clientById = new Map(db.clients.map((client) => [client.id, client]));
  const recentProjects = [...db.projects]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);

  return (
    <>
      <PageHeader
        eyebrow="Workspace overview"
        title={`Good to see you, ${user.name.split(" ")[0]}`}
        description="This demo app exists to be driven by the external acceptance walkthrough runner. Every interactive control below has a stable test id."
        actions={
          <Link href="/projects/new" className="btn btn-primary" data-testid="dashboard-new-project">
            <PlusIcon className="h-4 w-4" />
            New project
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active projects" value={activeProjects.length} hint={`${db.projects.length} total`} tone="indigo" />
        <StatCard label="Open tickets" value={openTickets.length} hint={`${db.tickets.length} all time`} tone="red" />
        <StatCard label="Active clients" value={activeClients.length} hint={`${db.clients.length} in the workspace`} tone="green" />
        <StatCard label="Team members" value={TEAM_MEMBERS.length} hint="Design, engineering, QA" tone="blue" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="card-pad">
            <SectionHeading
              title="Recent projects"
              description="The three newest client engagements."
              actions={
                <Link href="/projects" className="btn btn-ghost btn-sm" data-testid="dashboard-view-projects">
                  View all <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="mt-4 divide-y divide-slate-100">
              {recentProjects.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No projects yet. Create one to get started.
                </p>
              ) : (
                recentProjects.map((project) => {
                  const client = clientById.get(project.clientId);
                  return (
                    <Link
                      key={project.id}
                      href={`/projects/${project.id}`}
                      className="flex items-center gap-3 py-3.5 transition-colors hover:bg-slate-50/80"
                    >
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                        <SparkIcon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-900">
                          {project.name}
                        </span>
                        <span className="block truncate text-xs text-slate-500">
                          {client?.company ?? "Unassigned"} · {project.team.length} teammate
                          {project.team.length === 1 ? "" : "s"}
                        </span>
                      </span>
                      <Badge tone={statusTone(project.status)}>{titleCase(project.status)}</Badge>
                    </Link>
                  );
                })
              )}
            </div>
          </Card>

          <Card className="card-pad">
            <SectionHeading
              title="Tickets needing attention"
              description="Open and in-progress support work."
              actions={
                <Link href="/tickets" className="btn btn-ghost btn-sm" data-testid="dashboard-view-tickets">
                  View all <ArrowRightIcon className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="mt-4 space-y-2.5">
              {openTickets.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">No open tickets. Nice.</p>
              ) : (
                openTickets.slice(0, 4).map((ticket) => (
                  <Link
                    key={ticket.id}
                    href={`/tickets/${ticket.id}`}
                    className="flex items-center gap-3 rounded-xl border border-slate-100 px-3.5 py-3 transition-colors hover:border-indigo-100 hover:bg-indigo-50/30"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">
                        {ticket.subject}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {ticket.category} · {ticket.assignee}
                      </span>
                    </span>
                    <Badge tone={statusTone(ticket.priority)}>{titleCase(ticket.priority)}</Badge>
                  </Link>
                ))
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="card-pad">
            <SectionHeading title="Quick actions" description="Jump into the main flows." />
            <div className="mt-4 grid gap-2">
              <Link href="/projects/new" className="btn btn-secondary justify-start" data-testid="dashboard-quick-project">
                <PlusIcon className="h-4 w-4" /> Start a project
              </Link>
              <Link href="/clients/new" className="btn btn-secondary justify-start" data-testid="dashboard-quick-client">
                <PlusIcon className="h-4 w-4" /> Onboard a client
              </Link>
              <Link href="/tickets/new" className="btn btn-secondary justify-start" data-testid="dashboard-quick-ticket">
                <PlusIcon className="h-4 w-4" /> Open a ticket
              </Link>
            </div>
          </Card>

          <Card className="card-pad">
            <SectionHeading title="Activity" description="Latest workspace events." />
            <ol className="mt-4 space-y-4">
              {db.activities.slice(0, 5).map((activity) => (
                <li key={activity.id} className="flex gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                    <ClockIcon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm leading-5 text-slate-700">{activity.message}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatDate(activity.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <Card className="card-pad">
            <SectionHeading title="Team" description="People available for project work." />
            <div className="mt-4 flex flex-wrap gap-2">
              {TEAM_MEMBERS.map((member) => (
                <span key={member.id} className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-3">
                  <Avatar name={member.name} size="sm" />
                  <span className="text-xs font-medium text-slate-700">{member.name}</span>
                </span>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
