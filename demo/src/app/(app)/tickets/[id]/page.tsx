import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "@/components/icons";
import { TicketReplyForm } from "@/components/ticket-reply-form";
import { TicketStatusActions } from "@/components/ticket-actions";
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

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const db = await readDb();
  const ticket = db.tickets.find((candidate) => candidate.id === id);
  if (!ticket) notFound();

  const project = ticket.projectId
    ? db.projects.find((candidate) => candidate.id === ticket.projectId)
    : undefined;

  return (
    <>
      <Link
        href="/tickets"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800"
        data-testid="ticket-detail-back"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to tickets
      </Link>

      <PageHeader
        eyebrow={`${ticket.category} · ${ticket.assignee}`}
        title={ticket.subject}
        description={`Opened ${formatDate(ticket.createdAt)}${project ? ` against ${project.name}` : ""}.`}
        actions={<TicketStatusActions ticketId={ticket.id} status={ticket.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="card-pad">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone(ticket.status)} testId="ticket-detail-status">
                {titleCase(ticket.status)}
              </Badge>
              <Badge tone={statusTone(ticket.priority)} testId="ticket-detail-priority">
                {titleCase(ticket.priority)} priority
              </Badge>
              <Badge tone="slate" testId="ticket-detail-category">
                {ticket.category}
              </Badge>
            </div>
            <p className="mt-5 whitespace-pre-wrap text-sm leading-6 text-slate-700" data-testid="ticket-detail-description">
              {ticket.description}
            </p>
          </Card>

          <Card className="card-pad">
            <SectionHeading
              title="Conversation"
              description={`${ticket.replies.length} ${ticket.replies.length === 1 ? "reply" : "replies"}`}
            />
            <div className="mt-5 space-y-4" data-testid="ticket-replies">
              {ticket.replies.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
                  No replies yet. Start the conversation below.
                </p>
              ) : (
                ticket.replies.map((reply) => (
                  <div
                    key={reply.id}
                    className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3.5"
                    data-testid={`ticket-reply-${reply.id}`}
                  >
                    <div className="flex items-center gap-2">
                      <Avatar name={reply.author} size="sm" />
                      <p className="text-sm font-medium text-slate-900">{reply.author}</p>
                      <p className="text-xs text-slate-400">{formatDate(reply.createdAt)}</p>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-700">{reply.body}</p>
                  </div>
                ))
              )}
            </div>
            <TicketReplyForm ticketId={ticket.id} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="card-pad">
            <SectionHeading title="Ticket details" />
            <dl className="mt-4 space-y-4 text-sm">
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Priority</dt>
                <dd className="mt-1" data-testid="ticket-priority-badge">
                  <Badge tone={statusTone(ticket.priority)}>{titleCase(ticket.priority)}</Badge>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Assignee</dt>
                <dd className="mt-1 flex items-center gap-2 text-slate-900" data-testid="ticket-detail-assignee">
                  <Avatar name={ticket.assignee} size="sm" />
                  {ticket.assignee}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Project</dt>
                <dd className="mt-1 text-slate-900" data-testid="ticket-detail-project">
                  {project ? (
                    <Link href={`/projects/${project.id}`} className="font-medium text-indigo-600 hover:text-indigo-700">
                      {project.name}
                    </Link>
                  ) : (
                    "No project"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Opened</dt>
                <dd className="mt-1 text-slate-900">{formatDate(ticket.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">Reference</dt>
                <dd className="mt-1 font-mono text-xs text-slate-500">{ticket.id}</dd>
              </div>
            </dl>
          </Card>

          <Card className="card-pad">
            <SectionHeading title="Triage notes" />
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Keep the customer updated through replies. Resolve only after the fix has shipped and
              the reporter has confirmed the result.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
