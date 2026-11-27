import path from "node:path";

const root = import.meta.dir;
const outdir = path.join(root, "..", "proxy", "public");

const result = await Bun.build({
  entrypoints: [path.join(root, "src", "index.ts")],
  outdir,
  naming: "walkthrough.js",
  format: "iife",
  target: "browser",
  minify: false,
  sourcemap: "none",
});

if (!result.success) {
  console.error("Runner build failed:");
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

console.log(`Built runner → ${path.join(outdir, "walkthrough.js")}`);
