import { NextResponse } from "next/server";
import { badRequest, withUser } from "@/lib/api";
import { addActivity, mutateDb, newId, readDb, type Project } from "@/lib/db";
import { TEAM_MEMBERS } from "@/lib/team";

export async function POST(req: Request) {
  return withUser(async (user) => {
    const body = (await req.json().catch(() => null)) as
      | { name?: string; clientId?: string; description?: string; team?: string[] }
      | null;

    if (!body) return badRequest("Invalid request.");

    const name = String(body.name ?? "").trim();
    const clientId = String(body.clientId ?? "").trim();
    const description = String(body.description ?? "").trim();
    const allowedTeam = new Set(TEAM_MEMBERS.map((member) => member.id));
    const team = Array.isArray(body.team)
      ? body.team.filter((member): member is string => allowedTeam.has(member))
      : [];

    const fields: Record<string, string> = {};
    if (name.length < 3) fields.name = "Use at least 3 characters.";
    if (!clientId) fields.clientId = "Choose a client.";
    if (team.length === 0) fields.team = "Pick at least one teammate.";

    if (Object.keys(fields).length > 0) return badRequest("Check the highlighted fields.", fields);

    const db = await readDb();
    if (!db.clients.some((client) => client.id === clientId)) {
      return badRequest("That client no longer exists.", { clientId: "Choose an existing client." });
    }

    const project: Project = {
      id: newId("pr"),
      name,
      clientId,
      description,
      status: "planning",
      team,
      createdAt: new Date().toISOString(),
    };

    await mutateDb((current) => {
      current.projects.unshift(project);
      addActivity(current, `${user.name} created project ${name}`, user.name);
    });

    return NextResponse.json({ ok: true, project }, { status: 201 });
  });
}

export async function GET() {
  return withUser(async () => {
    const db = await readDb();
    return NextResponse.json({ projects: db.projects });
  });
}
