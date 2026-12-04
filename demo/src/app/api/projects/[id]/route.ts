import { NextResponse } from "next/server";
import { badRequest, withUser } from "@/lib/api";
import { addActivity, mutateDb, type Project, type ProjectStatus } from "@/lib/db";

const STATUSES: ProjectStatus[] = ["planning", "active", "on_hold", "completed"];

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withUser(async (user) => {
    const { id } = await context.params;
    const body = (await req.json().catch(() => null)) as { status?: string } | null;
    const status = body?.status as ProjectStatus | undefined;

    if (!status || !STATUSES.includes(status)) {
      return badRequest("Choose a valid project status.");
    }

    let project: Project | null = null;
    await mutateDb((db) => {
      const found = db.projects.find((candidate) => candidate.id === id);
      if (!found) return;
      found.status = status;
      project = found;
      addActivity(db, `${user.name} moved ${found.name} to ${status.replace("_", " ")}`, user.name);
    });

    if (!project) return NextResponse.json({ error: "Project not found." }, { status: 404 });
    return NextResponse.json({ ok: true, project });
  });
}
