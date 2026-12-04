import { NextResponse } from "next/server";
import { badRequest, withUser } from "@/lib/api";
import { addActivity, mutateDb, type Client, type ClientStatus } from "@/lib/db";

const STATUSES: ClientStatus[] = ["prospect", "active", "archived"];

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withUser(async (user) => {
    const { id } = await context.params;
    const body = (await req.json().catch(() => null)) as { status?: string } | null;
    const status = body?.status as ClientStatus | undefined;

    if (!status || !STATUSES.includes(status)) {
      return badRequest("Choose a valid client status.");
    }

    let client: Client | null = null;
    await mutateDb((db) => {
      const found = db.clients.find((candidate) => candidate.id === id);
      if (!found) return;
      found.status = status;
      client = found;
      addActivity(db, `${user.name} marked ${found.company} as ${status}`, user.name);
    });

    if (!client) return NextResponse.json({ error: "Client not found." }, { status: 404 });
    return NextResponse.json({ ok: true, client });
  });
}
