import { mountFatal, mountOverlay } from "./overlay";
import { drive, installFetchLog, seedWalkthrough, silentUi, startRun } from "./runner";
import { clear, load, save } from "./store";
import type { RunState, Walkthrough } from "./types";

const NAME_RE = /^[a-z0-9][a-z0-9-]*$/i;

function readConfig() {
  const injected = window.__WT_BOOT__;
  const params = new URLSearchParams(location.search);
  const walkthrough =
    (injected?.walkthrough ?? params.get("walkthrough") ?? "").trim() || null;
  const fast = injected?.fast ?? params.get("fast") === "1";
  return { walkthrough, fast };
}

async function fetchWalkthrough(name: string): Promise<Walkthrough> {
  if (!NAME_RE.test(name)) {
    throw new Error(`Invalid walkthrough name "${name}"`);
  }
  const response = await fetch(`/walkthroughs/${name}.json`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Walkthrough "${name}" was not found (HTTP ${response.status})`);
  }
  const data = (await response.json()) as Walkthrough;
  if (!data.name || !Array.isArray(data.steps) || data.steps.length === 0) {
    throw new Error(`Walkthrough "${name}" is malformed: missing name or steps`);
  }
  return data;
}

function startPath(walkthrough: Walkthrough) {
  const url = new URL(walkthrough.start ?? "/", location.origin);
  return url.pathname + url.search;
}

function currentPath() {
  return location.pathname + location.search;
}

async function restart(walkthrough: Walkthrough, index: number) {
  try {
    await seedWalkthrough(walkthrough);
    save({
      name: walkthrough.name,
      index: 0,
      pending: null,
      mode: "guided",
      fastUntil: Math.max(0, index),
      results: [],
      startedAt: Date.now(),
    });
    location.assign(startPath(walkthrough));
  } catch (error) {
    mountFatal(error instanceof Error ? error.message : String(error));
  }
}

async function main() {
  const config = readConfig();
  let state: RunState | null = load();

  if (config.walkthrough && state && state.name !== config.walkthrough) {
    clear();
    state = null;
  }

  if (!config.walkthrough && !state) return;

  try {
    if (!state) {
      if (!config.walkthrough) return;
      const walkthrough = await fetchWalkthrough(config.walkthrough);
      await startRun(walkthrough, config.fast ? "validate" : "guided");
      state = load();
      if (!state) throw new Error("Could not save walkthrough state");

      // Seeding logs the user in, then we begin at the walkthrough's start URL.
      if (currentPath() !== startPath(walkthrough)) {
        location.assign(startPath(walkthrough));
        return;
      }
    }

    const walkthrough = await fetchWalkthrough(state.name);
    installFetchLog();
    const ui =
      state.mode === "validate"
        ? silentUi()
        : mountOverlay(walkthrough, (index) => {
            void restart(walkthrough, index);
          });

    await drive(walkthrough, state, ui);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[walkthrough]", error);
    window.__walkthroughError = message;
    window.__walkthroughDone = true;
    window.__walkthroughProgress = {
      index: 0,
      total: 0,
      stepId: null,
      status: "failed",
    };
    if (state?.mode !== "validate") {
      mountFatal(message);
    }
  }
}

if (!window.__orbitWalkthroughBooted) {
  window.__orbitWalkthroughBooted = true;
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => void main(), { once: true });
  } else {
    void main();
  }
}
