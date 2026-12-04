import { NextResponse } from "next/server";
import { badRequest, withUser } from "@/lib/api";
import { addActivity, mutateDb, type Ticket, type TicketStatus } from "@/lib/db";

const STATUSES: TicketStatus[] = ["open", "in_progress", "resolved"];

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withUser(async (user) => {
    const { id } = await context.params;
    const body = (await req.json().catch(() => null)) as { status?: string } | null;
    const status = body?.status as TicketStatus | undefined;

    if (!status || !STATUSES.includes(status)) {
      return badRequest("Choose a valid ticket status.");
    }

    let ticket: Ticket | null = null;
    await mutateDb((db) => {
      const found = db.tickets.find((candidate) => candidate.id === id);
      if (!found) return;
      found.status = status;
      ticket = found;
      addActivity(db, `${user.name} moved ${found.subject} to ${status.replace("_", " ")}`, user.name);
    });

    if (!ticket) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
    return NextResponse.json({ ok: true, ticket });
  });
}
