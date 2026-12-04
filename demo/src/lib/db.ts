import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";

export const SESSION_COOKIE = "orbit_session";
export const DEMO_PASSWORD = "demo1234";

export type UserRole = "owner" | "admin" | "member";
export type ClientStatus = "prospect" | "active" | "archived";
export type ProjectStatus = "planning" | "active" | "on_hold" | "completed";
export type TicketStatus = "open" | "in_progress" | "resolved";
export type TicketPriority = "low" | "normal" | "high" | "urgent";

export interface NotificationPrefs {
  productUpdates: boolean;
  weeklyDigest: boolean;
  ticketAlerts: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  notifications: NotificationPrefs;
  createdAt: string;
}

export interface Session {
  token: string;
  userId: string;
  createdAt: string;
}

export interface Client {
  id: string;
  company: string;
  contactName: string;
  email: string;
  phone: string;
  country: string;
  status: ClientStatus;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  clientId: string;
  description: string;
  status: ProjectStatus;
  team: string[];
  createdAt: string;
}

export interface TicketReply {
  id: string;
  body: string;
  author: string;
  createdAt: string;
}

export interface Ticket {
  id: string;
  subject: string;
  description: string;
  priority: TicketPriority;
  category: string;
  status: TicketStatus;
  assignee: string;
  projectId: string | null;
  createdAt: string;
  replies: TicketReply[];
}

export interface Activity {
  id: string;
  message: string;
  actor: string;
  createdAt: string;
}

export interface Database {
  users: User[];
  sessions: Session[];
  clients: Client[];
  projects: Project[];
  tickets: Ticket[];
  activities: Activity[];
}

export interface SeedInput {
  seed?: string;
  user?: string;
  logout?: boolean;
}

const now = () => new Date().toISOString();

// DATABASE_URL points at the PR's Neon branch. Without it, everything falls
// back to the local JSON file so the demo still runs on a plain laptop.
const connectionString = process.env.DATABASE_URL ?? process.env.DATABASE_URL_UNPOOLED;

type Sql = ReturnType<typeof postgres>;

const sql: Sql | null = connectionString
  ? postgres(connectionString, { max: 1, prepare: false })
  : null;

const TABLE = "orbit_state";
const ROW_ID = "orbit";

let tableReady: Promise<void> | null = null;

/** Creates the single-row JSONB document table. Safe to call repeatedly. */
export function ensureTable(): Promise<void> {
  if (!sql) return Promise.resolve();
  if (!tableReady) {
    tableReady = (async () => {
      await sql`
        create table if not exists ${sql(TABLE)} (
          id text primary key,
          data jsonb not null,
          updated_at timestamptz not null default now()
        )
      `;
      // Guarantee a row exists so `select ... for update` always locks it.
      await sql`
        insert into ${sql(TABLE)} (id, data)
        values (${ROW_ID}, ${sql.json(createEmptyDb())})
        on conflict (id) do nothing
      `;
    })().catch((error) => {
      tableReady = null;
      throw error;
    });
  }
  return tableReady;
}

export function isPostgresBacked() {
  return sql !== null;
}

function resolveDbPath() {
  if (process.env.ORBIT_DB_PATH) {
    return path.resolve(process.env.ORBIT_DB_PATH);
  }

  // The demo app runs from demo/, while the companion proxy runs from the repo
  // root. Resolve the same file from either working directory.
  const cwd = process.cwd();
  if (existsSync(path.join(cwd, "demo"))) {
    return path.join(cwd, "demo", "data", "db.json");
  }
  return path.join(cwd, "data", "db.json");
}

const DB_PATH = resolveDbPath();

export function createEmptyDb(): Database {
  return {
    users: [],
    sessions: [],
    clients: [],
    projects: [],
    tickets: [],
    activities: [],
  };
}

function normalizeDb(parsed: Partial<Database>): Database {
  return {
    users: parsed.users ?? [],
    sessions: parsed.sessions ?? [],
    clients: parsed.clients ?? [],
    projects: parsed.projects ?? [],
    tickets: parsed.tickets ?? [],
    activities: parsed.activities ?? [],
  };
}

function readDbFile(): Database {
  if (!existsSync(DB_PATH)) {
    const db = createEmptyDb();
    writeDbFile(db);
    return db;
  }

  try {
    return normalizeDb(JSON.parse(readFileSync(DB_PATH, "utf8")) as Partial<Database>);
  } catch {
    const db = createEmptyDb();
    writeDbFile(db);
    return db;
  }
}

function writeDbFile(db: Database) {
  mkdirSync(path.dirname(DB_PATH), { recursive: true });
  writeFileSync(DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

export async function readDb(): Promise<Database> {
  if (!sql) return readDbFile();
  await ensureTable();
  const rows = await sql<{ data: Database }[]>`
    select data from ${sql(TABLE)} where id = ${ROW_ID}
  `;
  if (rows.length === 0) {
    const db = createEmptyDb();
    await writeDb(db);
    return db;
  }
  return normalizeDb(rows[0]!.data);
}

export async function writeDb(db: Database): Promise<void> {
  if (!sql) {
    writeDbFile(db);
    return;
  }
  await ensureTable();
  await sql`
    insert into ${sql(TABLE)} (id, data)
    values (${ROW_ID}, ${sql.json(db)})
    on conflict (id) do update
      set data = excluded.data, updated_at = now()
  `;
}

export async function mutateDb<T>(fn: (db: Database) => T): Promise<T> {
  if (!sql) {
    const db = readDbFile();
    const result = fn(db);
    writeDbFile(db);
    return result;
  }

  await ensureTable();
  // Serialize writers with a row lock so two API routes cannot lose updates.
  return sql.begin(async (tx) => {
    const rows = await tx<{ data: Database }[]>`
      select data from ${sql(TABLE)} where id = ${ROW_ID} for update
    `;
    const db = rows.length ? normalizeDb(rows[0]!.data) : createEmptyDb();
    const result = fn(db);
    await tx`
      insert into ${sql(TABLE)} (id, data)
      values (${ROW_ID}, ${tx.json(db)})
      on conflict (id) do update
        set data = excluded.data, updated_at = now()
    `;
    return result;
  });
}

export function newId(prefix: string) {
  return `${prefix}_${randomBytes(5).toString("hex")}`;
}

export function hashPassword(password: string) {
  return createHash("sha256").update(`orbit:${password}`).digest("hex");
}

export function addActivity(db: Database, message: string, actor = "QA User") {
  db.activities.unshift({ id: newId("ac"), message, actor, createdAt: now() });
  db.activities = db.activities.slice(0, 40);
}

export async function authenticate(email: string, password: string): Promise<User | null> {
  const db = await readDb();
  const normalized = email.trim().toLowerCase();
  const user = db.users.find((candidate) => candidate.email === normalized);
  if (!user) return null;
  return user.passwordHash === hashPassword(password) ? user : null;
}

export async function createSession(userId: string): Promise<string> {
  return mutateDb((db) => {
    const token = randomBytes(24).toString("hex");
    db.sessions.push({ token, userId, createdAt: now() });
    return token;
  });
}

export async function getUserForToken(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const db = await readDb();
  const session = db.sessions.find((candidate) => candidate.token === token);
  if (!session) return null;
  return db.users.find((candidate) => candidate.id === session.userId) ?? null;
}

export async function deleteSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await mutateDb((db) => {
    db.sessions = db.sessions.filter((session) => session.token !== token);
  });
}

export function publicUser(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    notifications: user.notifications,
  };
}

function seedClients(db: Database) {
  const acme: Client = {
    id: "cl_acme",
    company: "Acme Corp",
    contactName: "Jordan Lee",
    email: "jordan@acme.test",
    phone: "+1 415 555 0100",
    country: "United States",
    status: "active",
    createdAt: "2026-01-12T09:00:00.000Z",
  };
  const globex: Client = {
    id: "cl_globex",
    company: "Globex Industries",
    contactName: "Priya Raman",
    email: "priya@globex.test",
    phone: "+44 20 7946 0958",
    country: "United Kingdom",
    status: "prospect",
    createdAt: "2026-02-03T11:30:00.000Z",
  };
  const initech: Client = {
    id: "cl_initech",
    company: "Initech",
    contactName: "Sam Ortiz",
    email: "sam@initech.test",
    phone: "+1 512 555 0142",
    country: "United States",
    status: "active",
    createdAt: "2026-02-19T15:10:00.000Z",
  };

  db.clients.push(acme, globex, initech);
}

function seedWorkspaceData(db: Database) {
  seedClients(db);

  db.projects.push(
    {
      id: "pr_website",
      name: "Website Redesign",
      clientId: "cl_acme",
      description: "Rebuild the marketing site and move the blog to the new design system.",
      status: "active",
      team: ["ava", "noah"],
      createdAt: "2026-03-02T10:00:00.000Z",
    },
    {
      id: "pr_mobile",
      name: "Mobile App Discovery",
      clientId: "cl_globex",
      description: "Discovery sprint for a companion mobile app.",
      status: "planning",
      team: ["mia"],
      createdAt: "2026-03-18T13:45:00.000Z",
    },
  );

  db.tickets.push(
    {
      id: "tk_login",
      subject: "Login page returns 500",
      description: "Signing in with a valid account returns a server error on the staging site.",
      priority: "high",
      category: "Bug",
      status: "open",
      assignee: "Ava Chen",
      projectId: "pr_website",
      createdAt: "2026-03-20T08:20:00.000Z",
      replies: [],
    },
    {
      id: "tk_export",
      subject: "Export CSV missing columns",
      description: "The project export omits the client and status columns.",
      priority: "normal",
      category: "Bug",
      status: "in_progress",
      assignee: "Noah Patel",
      projectId: "pr_website",
      createdAt: "2026-03-21T14:05:00.000Z",
      replies: [
        {
          id: "rp_seed1",
          body: "Reproduced on the projects page. I am updating the export query.",
          author: "Noah Patel",
          createdAt: "2026-03-21T15:10:00.000Z",
        },
      ],
    },
  );

  db.activities.push(
    {
      id: "ac_seed1",
      message: "Noah Patel moved Export CSV missing columns to In progress",
      actor: "Noah Patel",
      createdAt: "2026-03-21T15:11:00.000Z",
    },
    {
      id: "ac_seed2",
      message: "Mia Torres created project Mobile App Discovery",
      actor: "Mia Torres",
      createdAt: "2026-03-18T13:45:00.000Z",
    },
    {
      id: "ac_seed3",
      message: "Ava Chen opened ticket Login page returns 500",
      actor: "Ava Chen",
      createdAt: "2026-03-20T08:20:00.000Z",
    },
  );
}

export async function seedDatabase(input: SeedInput) {
  const seed = input.seed ?? "empty-workspace";
  const db = createEmptyDb();

  if (seed === "workspace-with-data") {
    seedWorkspaceData(db);
  } else if (seed === "clients-only") {
    seedClients(db);
  }

  const email = (input.user ?? "qa-user@example.test").trim().toLowerCase();
  const user: User = {
    id: newId("us"),
    name: "QA User",
    email,
    passwordHash: hashPassword(DEMO_PASSWORD),
    role: "owner",
    notifications: {
      productUpdates: true,
      weeklyDigest: false,
      ticketAlerts: true,
    },
    createdAt: now(),
  };
  db.users.push(user);

  let token: string | null = null;
  if (!input.logout) {
    token = randomBytes(24).toString("hex");
    db.sessions.push({ token, userId: user.id, createdAt: now() });
  }

  await writeDb(db);
  return { user, token, seed };
}
