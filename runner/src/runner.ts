import {
  actionable,
  hasReactBinding,
  highlight,
  isVisible,
  pressKey,
  q,
  realClick,
  scrollTo,
  selectValue,
  sleep,
  typeInto,
  waitFor,
} from "./dom";
import { sendReport } from "./report";
import { loadCalls, recordCall, save, saveFinal } from "./store";
import type {
  Expect,
  OverlayUi,
  RunState,
  Step,
  StepResult,
  Walkthrough,
} from "./types";

const DEFAULT_TIMEOUT = 60000;

export function installFetchLog() {
  if (window.__orbitFetchLogInstalled) return;
  window.__orbitFetchLogInstalled = true;
  const original = window.fetch.bind(window);

  window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const response = await original(input, init);
    try {
      const url =
        typeof input === "string"
          ? input
          : input instanceof Request
            ? input.url
            : input.toString();
      const method = (
        init?.method ?? (input instanceof Request ? input.method : "GET")
      ).toUpperCase();
      recordCall({ url, method, status: response.status, at: Date.now() });
    } catch {
      // Logging must never break the app.
    }
    return response;
  }) as typeof fetch;
}

function describeExpect(expectation: Expect) {
  switch (expectation.type) {
    case "visible":
      return `"${expectation.target}" to be visible`;
    case "hidden":
      return `"${expectation.target}" to be hidden`;
    case "text":
      return `"${expectation.target}" to contain "${expectation.contains}"`;
    case "value":
      return `"${expectation.target}" to equal "${expectation.equals}"`;
    case "checked":
      return `"${expectation.target}" to be ${expectation.equals ? "checked" : "unchecked"}`;
    case "url":
      return `URL to contain "${expectation.contains}"`;
    case "api":
      return `an API call matching "${expectation.urlContains}" with status ${expectation.status}`;
  }
}

async function checkExpect(expectation: Expect): Promise<string | null> {
  const timeout = expectation.timeoutMs ?? DEFAULT_TIMEOUT;
  try {
    switch (expectation.type) {
      case "visible":
        await waitFor(() => isVisible(q(expectation.target)), timeout);
        break;
      case "hidden":
        await waitFor(() => !isVisible(q(expectation.target)), timeout);
        break;
      case "text":
        await waitFor(() => {
          const el = q(expectation.target);
          return el && (el.textContent ?? "").includes(expectation.contains);
        }, timeout);
        break;
      case "value":
        await waitFor(
          () => (q(expectation.target) as HTMLInputElement | null)?.value === expectation.equals,
          timeout,
        );
        break;
      case "checked":
        await waitFor(
          () =>
            (q(expectation.target) as HTMLInputElement | null)?.checked === expectation.equals,
          timeout,
        );
        break;
      case "url":
        await waitFor(() => location.href.includes(expectation.contains), timeout);
        break;
      case "api":
        await waitFor(
          () =>
            loadCalls().some(
              (call) =>
                call.url.includes(expectation.urlContains) &&
                call.status === expectation.status &&
                (!expectation.method ||
                  call.method === expectation.method.toUpperCase()),
            ),
          timeout,
        );
        break;
    }
    return null;
  } catch (error) {
    return `Expectation failed: ${describeExpect(expectation)}${
      error instanceof Error ? ` — ${error.message}` : ""
    }`;
  }
}

async function perform(step: Step, fast: boolean) {
  if (step.action === "goto") {
    location.assign(step.value ?? "/");
    await sleep(2500);
    return;
  }

  if (step.action === "wait") {
    await sleep(step.ms ?? 1000);
    return;
  }

  if (step.action === "note") return;

  if (!step.target) {
    throw new Error(`Step "${step.id}" needs a target for action "${step.action}"`);
  }

  let el: HTMLElement | null = null;
  try {
    el = await waitFor(() => {
      const found = q(step.target as string);
      return found && hasReactBinding(found) ? found : null;
    }, 12000);
  } catch {
    // Non-React targets still get a chance below; this is only a hydration guard.
    el = q(step.target as string);
  }
  if (!el) throw new Error(`Target "${step.target}" was not found`);

  scrollTo(el);
  await sleep(120);

  if (!fast) {
    await highlight(
      el,
      step.action === "click"
        ? "Click"
        : step.action === "fill"
          ? "Type"
          : step.action === "select"
            ? "Select"
            : undefined,
    );
  }

  const problem = actionable(el);
  if (problem) throw new Error(`${step.target}: ${problem}`);

  switch (step.action) {
    case "click":
      realClick(el);
      break;
    case "fill":
      await typeInto(el, step.value ?? "", fast ? 0 : 40);
      break;
    case "select":
      await selectValue(el, step.value ?? "");
      break;
    case "press":
      pressKey(el, step.value ?? "Enter");
      break;
    default:
      break;
  }

  await sleep(fast ? 80 : 140);
}

async function runStep(step: Step, state: RunState, fast: boolean): Promise<StepResult> {
  const started = Date.now();
  const result: StepResult = {
    stepId: step.id,
    auto: "pass",
    at: new Date().toISOString(),
  };

  try {
    if (state.pending !== step.id) {
      state.pending = step.id;
      // Save BEFORE acting: a click can navigate away and destroy this context.
      save(state);
      await perform(step, fast);
    }

    for (const expectation of step.expect ?? []) {
      const error = await checkExpect(expectation);
      if (error) {
        result.auto = "fail";
        result.error = error;
        break;
      }
    }
  } catch (error) {
    result.auto = "fail";
    result.error = error instanceof Error ? error.message : String(error);
  }

  state.pending = null;
  result.durationMs = Date.now() - started;
  return result;
}

function setProgress(
  index: number,
  total: number,
  stepId: string | null,
  status: "running" | "done" | "failed",
) {
  window.__walkthroughProgress = { index, total, stepId, status };
}

export async function seedWalkthrough(walkthrough: Walkthrough) {
  if (!walkthrough.setup) return;
  const response = await fetch("/api/dev/seed", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(walkthrough.setup),
  });
  if (!response.ok) {
    throw new Error(`Seed "${walkthrough.setup.seed}" failed with HTTP ${response.status}`);
  }
  await response.json().catch(() => null);
}

export async function startRun(walkthrough: Walkthrough, mode: RunState["mode"]) {
  await seedWalkthrough(walkthrough);
  save({
    name: walkthrough.name,
    index: 0,
    pending: null,
    mode,
    fastUntil: 0,
    results: [],
    startedAt: Date.now(),
  });
}

export async function drive(walkthrough: Walkthrough, state: RunState, ui: OverlayUi) {
  const total = walkthrough.steps.length;

  while (state.index < total) {
    const step = walkthrough.steps[state.index];
    if (!step) break;

    const fast = state.mode === "validate" || state.index < state.fastUntil;
    const resuming = state.pending === step.id;
    const replaying = state.index < state.fastUntil;

    setProgress(state.index, total, step.id, "running");
    ui.preview(step, state.index, total, { fast, replaying, resuming });

    if (!fast && !resuming) {
      await ui.nextClicked();
    }

    const result = await runStep(step, state, fast);

    if (!fast && step.judge && result.auto === "pass") {
      const verdict = await ui.askVerdict(step.judge);
      result.human = verdict.human;
    }

    if (fast && state.mode === "guided" && result.auto === "fail") {
      // Stop replaying and hand control back to the human at the next step.
      state.fastUntil = 0;
    }

    state.results.push(result);
    state.index += 1;
    save(state);
    ui.showResult(result);
  }

  window.__walkthroughResults = state.results;
  saveFinal(walkthrough.name, state.results);
  window.__walkthroughDone = true;
  setProgress(total, total, null, "done");
  const reportPath = await sendReport(walkthrough, state.results);
  ui.showReport(walkthrough, state.results, reportPath);
}

export function silentUi(): OverlayUi {
  return {
    preview() {},
    async nextClicked() {},
    async askVerdict() {
      return { human: "pass" };
    },
    showResult() {},
    showReport() {},
  };
}
