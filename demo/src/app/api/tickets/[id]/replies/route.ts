import { NextResponse } from "next/server";
import { badRequest, withUser } from "@/lib/api";
import { addActivity, mutateDb, newId, type Ticket } from "@/lib/db";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withUser(async (user) => {
    const { id } = await context.params;
    const body = (await req.json().catch(() => null)) as { body?: string } | null;
    const text = String(body?.body ?? "").trim();

    if (text.length < 2) return badRequest("Write a short reply first.");

    let ticket: Ticket | null = null;
    await mutateDb((db) => {
      const found = db.tickets.find((candidate) => candidate.id === id);
      if (!found) return;
      found.replies.push({
        id: newId("rp"),
        body: text,
        author: user.name,
        createdAt: new Date().toISOString(),
      });
      if (found.status === "open") found.status = "in_progress";
      ticket = found;
      addActivity(db, `${user.name} replied to ${found.subject}`, user.name);
    });

    if (!ticket) return NextResponse.json({ error: "Ticket not found." }, { status: 404 });
    return NextResponse.json({ ok: true, ticket }, { status: 201 });
  });
}
