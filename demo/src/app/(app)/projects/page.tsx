import Link from "next/link";
import { ArrowRightIcon, PlusIcon } from "@/components/icons";
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  PageHeader,
  statusTone,
  titleCase,
} from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { formatDate, teamMemberName } from "@/lib/team";

export const dynamic = "force-dynamic";

export default async function ProjectsPage() {
  await requireUser();
  const db = await readDb();
  const clientById = new Map(db.clients.map((client) => [client.id, client]));
  const projects = [...db.projects].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <PageHeader
        eyebrow="Delivery"
        title="Projects"
        description="Client engagements, the team assigned to each, and where they stand."
        actions={
          <Link href="/projects/new" className="btn btn-primary" data-testid="projects-new-button">
            <PlusIcon className="h-4 w-4" />
            New project
          </Link>
        }
      />

      {projects.length === 0 ? (
        <EmptyState
          title="No projects yet"
          description="Create the first project and assign a delivery team."
          action={
            <Link href="/projects/new" className="btn btn-primary" data-testid="projects-empty-new">
              <PlusIcon className="h-4 w-4" /> New project
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">All projects</h2>
              <p className="mt-0.5 text-xs text-slate-500">{projects.length} engagements</p>
            </div>
            <Badge tone="indigo">{projects.filter((project) => project.status === "active").length} active</Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]" data-testid="projects-table">
              <thead className="bg-slate-50/70">
                <tr>
                  <th className="table-head">Project</th>
                  <th className="table-head">Client</th>
                  <th className="table-head">Team</th>
                  <th className="table-head">Status</th>
                  <th className="table-head">Created</th>
                  <th className="table-head" aria-label="Open" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((project) => {
                  const client = clientById.get(project.clientId);
                  return (
                    <tr key={project.id} className="group hover:bg-slate-50/70">
                      <td className="table-cell">
                        <Link
                          href={`/projects/${project.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-700"
                          data-testid={`project-link-${project.id}`}
                        >
                          {project.name}
                        </Link>
                        <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                          {project.description || "No description"}
                        </p>
                      </td>
                      <td className="table-cell">{client?.company ?? "—"}</td>
                      <td className="table-cell">
                        <div className="flex -space-x-2">
                          {project.team.slice(0, 3).map((member) => (
                            <span key={member} title={teamMemberName(member)}>
                              <Avatar name={teamMemberName(member)} size="sm" />
                            </span>
                          ))}
                          {project.team.length > 3 ? (
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-slate-100 text-[10px] font-semibold text-slate-600">
                              +{project.team.length - 3}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="table-cell">
                        <Badge tone={statusTone(project.status)}>{titleCase(project.status)}</Badge>
                      </td>
                      <td className="table-cell whitespace-nowrap text-slate-500">
                        {formatDate(project.createdAt)}
                      </td>
                      <td className="table-cell text-right">
                        <Link
                          href={`/projects/${project.id}`}
                          className="inline-flex text-slate-400 transition-colors group-hover:text-indigo-600"
                          aria-label={`Open ${project.name}`}
                        >
                          <ArrowRightIcon className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
