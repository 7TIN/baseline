import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";
import type { User } from "./db";

export async function withUser(
  handler: (user: User) => Promise<NextResponse> | NextResponse,
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return handler(user);
}

export function badRequest(error: string, fields?: Record<string, string>) {
  return NextResponse.json({ error, fields }, { status: 400 });
}

export function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
