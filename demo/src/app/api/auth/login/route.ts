import { NextResponse } from "next/server";
import { isEmail } from "@/lib/api";
import { sessionCookie } from "@/lib/auth";
import { authenticate, createSession, publicUser } from "@/lib/db";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as
    | { email?: string; password?: string }
    | null;

  if (!body) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const fields: Record<string, string> = {};

  if (!isEmail(email)) fields.email = "Enter a valid email address.";
  if (!password) fields.password = "Enter your password.";

  if (Object.keys(fields).length > 0) {
    return NextResponse.json({ error: "Check the highlighted fields.", fields }, { status: 400 });
  }

  const user = await authenticate(email, password);
  if (!user) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const token = await createSession(user.id);
  const response = NextResponse.json({ ok: true, user: publicUser(user) });
  response.cookies.set(sessionCookie(token));
  return response;
}
