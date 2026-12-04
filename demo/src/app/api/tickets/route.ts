import { NextResponse } from "next/server";
import { badRequest, withUser } from "@/lib/api";
import {
  addActivity,
  mutateDb,
  newId,
  readDb,
  type Ticket,
  type TicketPriority,
} from "@/lib/db";
import { TEAM_NAMES, TICKET_CATEGORIES } from "@/lib/team";

const PRIORITIES: TicketPriority[] = ["low", "normal", "high", "urgent"];

export async function POST(req: Request) {
  return withUser(async (user) => {
    const body = (await req.json().catch(() => null)) as
      | {
          subject?: string;
          description?: string;
          priority?: string;
          category?: string;
          assignee?: string;
          projectId?: string;
        }
      | null;

    if (!body) return badRequest("Invalid request.");

    const subject = String(body.subject ?? "").trim();
    const description = String(body.description ?? "").trim();
    const priority = body.priority as TicketPriority | undefined;
    const category = String(body.category ?? "").trim();
    const assignee = String(body.assignee ?? "").trim();
    const projectId = String(body.projectId ?? "").trim();

    const fields: Record<string, string> = {};
    if (subject.length < 5) fields.subject = "Use at least 5 characters.";
    if (description.length < 10) fields.description = "Describe the issue in at least 10 characters.";
    if (!priority || !PRIORITIES.includes(priority)) fields.priority = "Choose a priority.";
    if (!TICKET_CATEGORIES.includes(category)) fields.category = "Choose a category.";
    if (!TEAM_NAMES.includes(assignee)) fields.assignee = "Choose an assignee.";

    if (Object.keys(fields).length > 0) return badRequest("Check the highlighted fields.", fields);

    const db = await readDb();
    if (projectId && !db.projects.some((project) => project.id === projectId)) {
      return badRequest("That project no longer exists.", { projectId: "Choose an existing project." });
    }

    const ticket: Ticket = {
      id: newId("tk"),
      subject,
      description,
      priority: priority as TicketPriority,
      category,
      status: "open",
      assignee,
      projectId: projectId || null,
      createdAt: new Date().toISOString(),
      replies: [],
    };

    await mutateDb((current) => {
      current.tickets.unshift(ticket);
      addActivity(current, `${user.name} opened ticket ${subject}`, user.name);
    });

    return NextResponse.json({ ok: true, ticket }, { status: 201 });
  });
}

export async function GET() {
  return withUser(async () => {
    const db = await readDb();
    return NextResponse.json({ tickets: db.tickets });
  });
}
