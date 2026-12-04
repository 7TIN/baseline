import { ensureTable, isPostgresBacked } from "../src/lib/db";

if (!isPostgresBacked()) {
  console.error("DATABASE_URL is required for db:migrate.");
  process.exit(1);
}

await ensureTable();
console.log("orbit_state is ready");
