import { NextResponse } from "next/server";
import { badRequest, withUser } from "@/lib/api";
import { mutateDb, type NotificationPrefs } from "@/lib/db";

export async function POST(req: Request) {
  return withUser(async (user) => {
    const body = (await req.json().catch(() => null)) as Partial<NotificationPrefs> | null;
    if (!body) return badRequest("Invalid request.");

    const notifications: NotificationPrefs = {
      productUpdates: Boolean(body.productUpdates),
      weeklyDigest: Boolean(body.weeklyDigest),
      ticketAlerts: Boolean(body.ticketAlerts),
    };

    await mutateDb((db) => {
      const found = db.users.find((candidate) => candidate.id === user.id);
      if (found) found.notifications = notifications;
    });

    return NextResponse.json({ ok: true, notifications });
  });
}
