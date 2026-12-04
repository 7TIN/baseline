import { NextResponse } from "next/server";
import { isEmail } from "@/lib/api";
import { sessionCookie } from "@/lib/auth";
import {
  addActivity,
  createSession,
  hashPassword,
  mutateDb,
  newId,
  publicUser,
  readDb,
  type User,
} from "@/lib/db";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as
    | {
        name?: string;
        email?: string;
        password?: string;
        confirmPassword?: string;
      }
    | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const confirmPassword = String(body.confirmPassword ?? "");
  const fields: Record<string, string> = {};

  if (name.length < 2) fields.name = "Enter your full name.";
  if (!isEmail(email)) fields.email = "Enter a valid email address.";
  if (password.length < 8) fields.password = "Use at least 8 characters.";
  if (password !== confirmPassword) fields.confirmPassword = "Passwords do not match.";

  if (Object.keys(fields).length > 0) {
    return NextResponse.json({ error: "Check the highlighted fields.", fields }, { status: 400 });
  }

  const existing = (await readDb()).users.find((user) => user.email === email);
  if (existing) {
    return NextResponse.json(
      { error: "An account with that email already exists.", fields: { email: "Email already in use." } },
      { status: 409 },
    );
  }

  const user: User = {
    id: newId("us"),
    name,
    email,
    passwordHash: hashPassword(password),
    role: "owner",
    notifications: {
      productUpdates: true,
      weeklyDigest: true,
      ticketAlerts: true,
    },
    createdAt: new Date().toISOString(),
  };

  await mutateDb((db) => {
    db.users.push(user);
    addActivity(db, `${name} joined the workspace`, name);
  });

  const token = await createSession(user.id);
  const response = NextResponse.json({ ok: true, user: publicUser(user) }, { status: 201 });
  response.cookies.set(sessionCookie(token));
  return response;
}
