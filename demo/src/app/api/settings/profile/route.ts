import { NextResponse } from "next/server";
import { badRequest, isEmail, withUser } from "@/lib/api";
import { addActivity, mutateDb, publicUser, readDb } from "@/lib/db";

export async function POST(req: Request) {
  return withUser(async (user) => {
    const body = (await req.json().catch(() => null)) as
      | { name?: string; email?: string }
      | null;

    if (!body) return badRequest("Invalid request.");

    const name = String(body.name ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const fields: Record<string, string> = {};

    if (name.length < 2) fields.name = "Enter your full name.";
    if (!isEmail(email)) fields.email = "Enter a valid email address.";

    if (Object.keys(fields).length > 0) return badRequest("Check the highlighted fields.", fields);

    const duplicate = (await readDb()).users.find(
      (candidate) => candidate.email === email && candidate.id !== user.id,
    );
    if (duplicate) {
      return badRequest("That email is already in use.", { email: "Email already in use." });
    }

    let updated = user;
    await mutateDb((db) => {
      const found = db.users.find((candidate) => candidate.id === user.id);
      if (!found) return;
      found.name = name;
      found.email = email;
      updated = found;
      addActivity(db, `${name} updated their profile`, name);
    });

    return NextResponse.json({ ok: true, user: publicUser(updated) });
  });
}
