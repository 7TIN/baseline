import Link from "next/link";
import { ArrowRightIcon, PlusIcon } from "@/components/icons";
import {
  Badge,
  Card,
  EmptyState,
  PageHeader,
  statusTone,
  titleCase,
} from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { formatDate } from "@/lib/team";

export const dynamic = "force-dynamic";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
];

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const filter = FILTERS.find((item) => item.value === params.status)?.value ?? "all";
  const db = await readDb();
  const projectById = new Map(db.projects.map((project) => [project.id, project]));
  const tickets = [...db.tickets]
    .filter((ticket) => filter === "all" || ticket.status === filter)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <PageHeader
        eyebrow="Support"
        title="Tickets"
        description="Issues and requests raised against client projects. Assign, discuss, and resolve."
        actions={
          <Link href="/tickets/new" className="btn btn-primary" data-testid="tickets-new-button">
            <PlusIcon className="h-4 w-4" />
            New ticket
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {FILTERS.map((item) => {
          const count =
            item.value === "all"
              ? db.tickets.length
              : db.tickets.filter((ticket) => ticket.status === item.value).length;
          const active = filter === item.value;
          return (
            <Link
              key={item.value}
              href={item.value === "all" ? "/tickets" : `/tickets?status=${item.value}`}
              className={`btn btn-sm ${active ? "btn-primary" : "btn-secondary"}`}
              data-testid={`ticket-filter-${item.value}`}
            >
              {item.label}
              <span className={active ? "text-white/70" : "text-slate-400"}>{count}</span>
            </Link>
          );
        })}
      </div>

      {tickets.length === 0 ? (
        <EmptyState
          title={filter === "all" ? "No tickets yet" : `No ${titleCase(filter)} tickets`}
          description="Open a ticket to start a support thread."
          action={
            <Link href="/tickets/new" className="btn btn-primary" data-testid="tickets-empty-new">
              <PlusIcon className="h-4 w-4" /> New ticket
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]" data-testid="tickets-table">
              <thead className="bg-slate-50/70">
                <tr>
                  <th className="table-head">Subject</th>
                  <th className="table-head">Priority</th>
                  <th className="table-head">Category</th>
                  <th className="table-head">Assignee</th>
                  <th className="table-head">Project</th>
                  <th className="table-head">Status</th>
                  <th className="table-head">Opened</th>
                  <th className="table-head" aria-label="Open" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.map((ticket) => {
                  const project = ticket.projectId ? projectById.get(ticket.projectId) : undefined;
                  return (
                    <tr key={ticket.id} className="group hover:bg-slate-50/70">
                      <td className="table-cell">
                        <Link
                          href={`/tickets/${ticket.id}`}
                          className="font-medium text-slate-900 hover:text-indigo-700"
                          data-testid={`ticket-link-${ticket.id}`}
                        >
                          {ticket.subject}
                        </Link>
                        <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                          {ticket.description}
                        </p>
                      </td>
                      <td className="table-cell">
                        <Badge tone={statusTone(ticket.priority)}>{titleCase(ticket.priority)}</Badge>
                      </td>
                      <td className="table-cell text-slate-600">{ticket.category}</td>
                      <td className="table-cell text-slate-600">{ticket.assignee}</td>
                      <td className="table-cell text-slate-600">{project?.name ?? "—"}</td>
                      <td className="table-cell">
                        <Badge tone={statusTone(ticket.status)}>{titleCase(ticket.status)}</Badge>
                      </td>
                      <td className="table-cell whitespace-nowrap text-slate-500">
                        {formatDate(ticket.createdAt)}
                      </td>
                      <td className="table-cell text-right">
                        <Link
                          href={`/tickets/${ticket.id}`}
                          className="inline-flex text-slate-400 transition-colors group-hover:text-indigo-600"
                          aria-label={`Open ${ticket.subject}`}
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
