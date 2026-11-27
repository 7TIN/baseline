import { $ } from "bun";
import path from "node:path";

const root = path.resolve(import.meta.dir, "..");

console.log("Building walkthrough runner…");
await $`bun run ${path.join(root, "runner", "build.ts")}`;

const demo = Bun.spawn(["bun", "run", "dev"], {
  cwd: path.join(root, "demo"),
  stdio: ["ignore", "inherit", "inherit"],
  env: { ...process.env, FORCE_COLOR: "1" },
});

const proxy = Bun.spawn(["bun", "--watch", path.join(root, "proxy", "src", "server.ts")], {
  cwd: root,
  stdio: ["ignore", "inherit", "inherit"],
  env: { ...process.env, FORCE_COLOR: "1" },
});

let shuttingDown = false;
function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  demo.kill();
  proxy.kill();
  setTimeout(() => process.exit(code), 250);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

const first = await Promise.race([
  demo.exited.then((code) => ({ name: "demo", code })),
  proxy.exited.then((code) => ({ name: "proxy", code })),
]);

if (!shuttingDown) {
  console.error(`${first.name} exited with code ${first.code ?? "unknown"}; stopping the other process.`);
  shutdown(first.code ?? 1);
}
