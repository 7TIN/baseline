import { NextResponse } from "next/server";
import { badRequest, isEmail, withUser } from "@/lib/api";
import { addActivity, mutateDb, newId, readDb, type Client } from "@/lib/db";
import { COUNTRIES } from "@/lib/team";

export async function POST(req: Request) {
  return withUser(async (user) => {
    const body = (await req.json().catch(() => null)) as
      | {
          company?: string;
          contactName?: string;
          email?: string;
          phone?: string;
          country?: string;
        }
      | null;

    if (!body) return badRequest("Invalid request.");

    const company = String(body.company ?? "").trim();
    const contactName = String(body.contactName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const phone = String(body.phone ?? "").trim();
    const country = String(body.country ?? "").trim();

    const fields: Record<string, string> = {};
    if (company.length < 2) fields.company = "Use at least 2 characters.";
    if (contactName.length < 2) fields.contactName = "Enter the main contact.";
    if (!isEmail(email)) fields.email = "Enter a valid email address.";
    if (!COUNTRIES.includes(country)) fields.country = "Choose a country.";

    if (Object.keys(fields).length > 0) return badRequest("Check the highlighted fields.", fields);

    const duplicate = (await readDb()).clients.find(
      (client) => client.company.toLowerCase() === company.toLowerCase(),
    );
    if (duplicate) {
      return badRequest("That company is already in the workspace.", {
        company: "A client with this company already exists.",
      });
    }

    const client: Client = {
      id: newId("cl"),
      company,
      contactName,
      email,
      phone,
      country,
      status: "prospect",
      createdAt: new Date().toISOString(),
    };

    await mutateDb((db) => {
      db.clients.unshift(client);
      addActivity(db, `${user.name} onboarded client ${company}`, user.name);
    });

    return NextResponse.json({ ok: true, client }, { status: 201 });
  });
}

export async function GET() {
  return withUser(async () => {
    const db = await readDb();
    return NextResponse.json({ clients: db.clients });
  });
}
