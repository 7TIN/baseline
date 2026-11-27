import { readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");
const walkthroughDir = path.join(root, "walkthroughs");
const base = process.env.WALKTHROUGH_BASE ?? "http://localhost:4000";

const requested = process.argv.slice(2);
const names =
  requested.length > 0
    ? requested
    : readdirSync(walkthroughDir)
        .filter((file) => file.endsWith(".json"))
        .map((file) => file.replace(/\.json$/, ""))
        .sort();

if (names.length === 0) {
  console.error("No walkthroughs found.");
  process.exit(1);
}

console.log(`Validating ${names.length} walkthrough(s) against ${base}`);
console.log("");

const failed: string[] = [];

for (const name of names) {
  const result = Bun.spawnSync(
    ["bun", "run", path.join(root, "scripts", "validate-walkthrough.ts"), name, base],
    { cwd: root, stdout: "inherit", stderr: "inherit" },
  );
  if (result.exitCode !== 0) failed.push(name);
  console.log("");
}

if (failed.length > 0) {
  console.error(`Failed: ${failed.join(", ")}`);
  process.exit(1);
}

console.log(`All ${names.length} walkthrough(s) passed.`);
