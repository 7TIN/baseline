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
import { formatDate } from "@/lib/team";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  await requireUser();
  const db = await readDb();
  const clients = [...db.clients].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const projectCount = new Map<string, number>();
  for (const project of db.projects) {
    projectCount.set(project.clientId, (projectCount.get(project.clientId) ?? 0) + 1);
  }

  return (
    <>
      <PageHeader
        eyebrow="Relationships"
        title="Clients"
        description="Accounts in the workspace, their main contact, and the projects attached to them."
        actions={
          <Link href="/clients/new" className="btn btn-primary" data-testid="clients-new-button">
            <PlusIcon className="h-4 w-4" />
            Onboard client
          </Link>
        }
      />

      {clients.length === 0 ? (
        <EmptyState
          title="No clients yet"
          description="Onboard the first client so projects have somewhere to live."
          action={
            <Link href="/clients/new" className="btn btn-primary" data-testid="clients-empty-new">
              <PlusIcon className="h-4 w-4" /> Onboard client
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">All clients</h2>
              <p className="mt-0.5 text-xs text-slate-500">{clients.length} accounts</p>
            </div>
            <Badge tone="green">
              {clients.filter((client) => client.status === "active").length} active
            </Badge>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px]" data-testid="clients-table">
              <thead className="bg-slate-50/70">
                <tr>
                  <th className="table-head">Company</th>
                  <th className="table-head">Main contact</th>
                  <th className="table-head">Country</th>
                  <th className="table-head">Projects</th>
                  <th className="table-head">Status</th>
                  <th className="table-head">Added</th>
                  <th className="table-head" aria-label="Open" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clients.map((client) => (
                  <tr key={client.id} className="group hover:bg-slate-50/70">
                    <td className="table-cell">
                      <Link
                        href={`/clients/${client.id}`}
                        className="font-medium text-slate-900 hover:text-indigo-700"
                        data-testid={`client-link-${client.id}`}
                      >
                        {client.company}
                      </Link>
                    </td>
                    <td className="table-cell">
                      <span className="flex items-center gap-2">
                        <Avatar name={client.contactName} size="sm" />
                        <span>
                          <span className="block text-sm text-slate-800">{client.contactName}</span>
                          <span className="block text-xs text-slate-500">{client.email}</span>
                        </span>
                      </span>
                    </td>
                    <td className="table-cell text-slate-500">{client.country}</td>
                    <td className="table-cell">{projectCount.get(client.id) ?? 0}</td>
                    <td className="table-cell">
                      <Badge tone={statusTone(client.status)}>{titleCase(client.status)}</Badge>
                    </td>
                    <td className="table-cell whitespace-nowrap text-slate-500">
                      {formatDate(client.createdAt)}
                    </td>
                    <td className="table-cell text-right">
                      <Link
                        href={`/clients/${client.id}`}
                        className="inline-flex text-slate-400 transition-colors group-hover:text-indigo-600"
                        aria-label={`Open ${client.company}`}
                      >
                        <ArrowRightIcon className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}
