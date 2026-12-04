import { ensureTable, isPostgresBacked, seedDatabase } from "../src/lib/db";

if (!isPostgresBacked()) {
  console.error("DATABASE_URL is required for db:seed.");
  process.exit(1);
}

await ensureTable();
const result = await seedDatabase({
  seed: "workspace-with-data",
  user: "qa-user@example.test",
});
console.log(`Seeded workspace-with-data for ${result.user.email}`);
