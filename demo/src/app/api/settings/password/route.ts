import { NextResponse } from "next/server";
import { badRequest, withUser } from "@/lib/api";
import { hashPassword, mutateDb } from "@/lib/db";

export async function POST(req: Request) {
  return withUser(async (user) => {
    const body = (await req.json().catch(() => null)) as
      | { currentPassword?: string; newPassword?: string; confirmPassword?: string }
      | null;

    if (!body) return badRequest("Invalid request.");

    const currentPassword = String(body.currentPassword ?? "");
    const newPassword = String(body.newPassword ?? "");
    const confirmPassword = String(body.confirmPassword ?? "");
    const fields: Record<string, string> = {};

    if (user.passwordHash !== hashPassword(currentPassword)) {
      fields.currentPassword = "Current password is incorrect.";
    }
    if (newPassword.length < 8) fields.newPassword = "Use at least 8 characters.";
    if (newPassword !== confirmPassword) fields.confirmPassword = "Passwords do not match.";

    if (Object.keys(fields).length > 0) return badRequest("Check the highlighted fields.", fields);

    await mutateDb((db) => {
      const found = db.users.find((candidate) => candidate.id === user.id);
      if (found) found.passwordHash = hashPassword(newPassword);
    });

    return NextResponse.json({ ok: true });
  });
}
