import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import type { Locator, Walkthrough } from "../runner/src/types";

const name = process.argv[2];
if (!name) {
  console.error("Usage: bun run scripts/validate-walkthrough.ts <walkthrough-name> [baseUrl]");
  process.exit(2);
}

const base = (process.argv[3] ?? process.env.WALKTHROUGH_BASE ?? "http://localhost:4000").replace(
  /\/$/,
  "",
);
const root = path.resolve(import.meta.dir, "..");
const outDir = path.join(root, "artifacts", name);
const videoDir = path.join(outDir, "video");
mkdirSync(videoDir, { recursive: true });

interface Progress {
  index: number;
  total: number;
  stepId: string | null;
  status: "running" | "done" | "failed";
}

interface StepResult {
  stepId: string;
  auto: "pass" | "fail";
  human?: "pass" | "fail";
  error?: string;
  durationMs?: number;
}

// The in-page runner performs the steps (including locator resolution); this
// preflight mirrors the runner's locator schema so a generated spec with a
// malformed locator fails fast with a precise message instead of timing out.
const LOCATOR_BYS: ReadonlySet<Locator["by"]> = new Set([
  "testid",
  "role",
  "label",
  "text",
  "css",
]);
const TARGET_ACTIONS: ReadonlySet<string> = new Set(["click", "fill", "select", "press"]);
const TARGET_EXPECTS: ReadonlySet<string> = new Set([
  "visible",
  "hidden",
  "text",
  "value",
  "checked",
]);

function locatorError(value: unknown, where: string): string | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return `${where}: locator must be an object`;
  }
  const locator = value as Record<string, unknown>;
  const by = locator.by;
  if (typeof by !== "string" || !LOCATOR_BYS.has(by as Locator["by"])) {
    return `${where}: locator.by must be one of testid, role, label, text, css`;
  }
  if (by === "role") {
    if (typeof locator.role !== "string" || locator.role.trim().length === 0) {
      return `${where}: role locator needs a non-empty role`;
    }
    if (locator.name !== undefined && typeof locator.name !== "string") {
      return `${where}: role locator name must be a string`;
    }
    return null;
  }
  if (typeof locator.value !== "string" || locator.value.trim().length === 0) {
    return `${where}: ${by} locator needs a non-empty value`;
  }
  return null;
}

function targetError(
  owner: Record<string, unknown>,
  where: string,
  required: boolean,
): string | null {
  if (owner.target !== undefined && typeof owner.target !== "string") {
    return `${where}: target must be a string data-testid`;
  }
  if (owner.locator !== undefined) {
    const error = locatorError(owner.locator, where);
    if (error) return error;
  }
  if (required && !owner.target && !owner.locator) {
    return `${where}: needs a target or locator`;
  }
  return null;
}

async function loadSpecError(): Promise<string | null> {
  let spec: Walkthrough;
  try {
    const response = await fetch(new URL(`/walkthroughs/${encodeURIComponent(name!)}.json`, base));
    if (!response.ok) {
      return `walkthrough "${name}" not found (HTTP ${response.status})`;
    }
    spec = (await response.json()) as Walkthrough;
  } catch (error) {
    return `could not load walkthrough "${name}": ${
      error instanceof Error ? error.message : String(error)
    }`;
  }

  if (!spec || !Array.isArray(spec.steps) || spec.steps.length === 0) {
    return `walkthrough "${name}" is malformed: missing steps`;
  }

  const errors: string[] = [];
  spec.steps.forEach((step, index) => {
    const where = `step "${typeof step.id === "string" && step.id ? step.id : index + 1}"`;
    const stepError = targetError(
      step as unknown as Record<string, unknown>,
      where,
      TARGET_ACTIONS.has(step.action),
    );
    if (stepError) errors.push(stepError);

    for (const expectation of step.expect ?? []) {
      const record = expectation as unknown as Record<string, unknown>;
      const error = targetError(record, where, TARGET_EXPECTS.has(String(record.type)));
      if (error) errors.push(error);
    }
  });

  return errors.length > 0 ? errors.join("; ") : null;
}

const specError = await loadSpecError();
if (specError) {
  console.error(`FAIL ${name}: ${specError}`);
  process.exit(1);
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  recordVideo: { dir: videoDir, size: { width: 1440, height: 900 } },
});
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await context.newPage();

const consoleErrors: string[] = [];
page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(`console: ${message.text()}`);
});

let fatal: string | null = null;
let results: StepResult[] | null = null;
const captured = new Set<number>();
const deadline = Date.now() + 420_000;

try {
  await page.goto(`${base}/?walkthrough=${encodeURIComponent(name)}&fast=1`, {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });

  while (Date.now() < deadline) {
    let snapshot:
      | {
          done: boolean;
          error: string | null;
          results: StepResult[] | null;
          final: { name: string; results: StepResult[] } | null;
          progress: Progress | null;
        }
      | null = null;

    try {
      snapshot = await page.evaluate(() => ({
        done: Boolean((window as unknown as { __walkthroughDone?: boolean }).__walkthroughDone),
        error:
          (window as unknown as { __walkthroughError?: string }).__walkthroughError ?? null,
        results:
          (window as unknown as { __walkthroughResults?: StepResult[] })
            .__walkthroughResults ?? null,
        progress:
          (window as unknown as { __walkthroughProgress?: Progress }).__walkthroughProgress ??
          null,
        final: (() => {
          try {
            return JSON.parse(sessionStorage.getItem("wt:final:v1") || "null");
          } catch {
            return null;
          }
        })(),
      }));
    } catch {
      // Navigation destroyed the execution context; retry on the next tick.
    }

    if (snapshot) {
      const progress = snapshot.progress;
      if (
        progress &&
        progress.status === "running" &&
        progress.stepId &&
        !captured.has(progress.index)
      ) {
        captured.add(progress.index);
        const label = `${String(progress.index + 1).padStart(2, "0")}-${progress.stepId}`;
        try {
          await page.screenshot({ path: path.join(outDir, `step-${label}.png`) });
        } catch {
          // A navigation can race the screenshot; the trace still has it.
        }
      }

      if (snapshot.error) fatal = snapshot.error;

      // Results are written at the end of the run and persisted so they survive
      // a full navigation triggered by the app just as the run finishes.
      if (snapshot.final?.name === name && snapshot.final.results.length > 0) {
        results = snapshot.final.results;
        break;
      }
      if (snapshot.results && snapshot.results.length > 0) {
        results = snapshot.results;
        break;
      }
      if (snapshot.done) {
        results = snapshot.results ?? [];
        break;
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  if (!results && !fatal) fatal = "Timed out waiting for the walkthrough to finish.";
  try {
    await page.screenshot({ path: path.join(outDir, "final.png") });
  } catch {
    // Ignore final screenshot failures.
  }
} catch (error) {
  fatal = error instanceof Error ? error.message : String(error);
}

try {
  await context.tracing.stop({ path: path.join(outDir, "trace.zip") });
} catch {
  // Tracing is best-effort.
}
await context.close();
await browser.close();

const failed = (results ?? []).filter(
  (result) => result.auto === "fail" || result.human === "fail",
);

writeFileSync(
  path.join(outDir, "results.json"),
  JSON.stringify(
    {
      name,
      base,
      fatal,
      results,
      consoleErrors,
      generatedAt: new Date().toISOString(),
      artifacts: {
        dir: outDir,
        trace: "trace.zip",
        final: "final.png",
        video: "video/",
        steps: [...captured].sort((a, b) => a - b).length,
      },
    },
    null,
    2,
  ),
  "utf8",
);

if (fatal) {
  console.error(`FAIL ${name}: ${fatal}`);
  console.error(`Artifacts: ${outDir}`);
  process.exit(1);
}

if (failed.length > 0) {
  console.error(`FAIL ${name}: ${failed.length} step(s) failed`);
  for (const result of failed) {
    console.error(`  - ${result.stepId}: ${result.error ?? "human verdict: wrong"}`);
  }
  console.error(`Artifacts: ${outDir}`);
  process.exit(1);
}

console.log(`PASS ${name}: ${results?.length ?? 0} steps`);
console.log(`Artifacts: ${outDir}`);
