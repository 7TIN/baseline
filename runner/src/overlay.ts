import { downloadReport, summarize, toMarkdown } from "./report";
import type { OverlayUi, Step, StepResult, Walkthrough } from "./types";

const STYLES = `
  :host { all: initial; }
  .wrap {
    pointer-events: none;
    position: fixed;
    inset: auto 0 16px 0;
    display: flex;
    justify-content: center;
    z-index: 2147483647;
    padding: 0 16px;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  .bar {
    pointer-events: auto;
    width: min(760px, 100%);
    background: #0f172a;
    color: #e2e8f0;
    border: 1px solid rgba(148, 163, 184, .22);
    border-radius: 14px;
    box-shadow: 0 18px 50px rgba(2, 6, 23, .45), 0 2px 8px rgba(2, 6, 23, .3);
    padding: 12px 15px 13px;
    transition: opacity .2s ease, transform .2s ease;
  }
  .bar.fatal { border-color: rgba(248, 113, 113, .5); }
  .top { display: flex; align-items: center; gap: 8px; }
  .dot {
    width: 7px; height: 7px; border-radius: 999px; background: #818cf8;
    box-shadow: 0 0 0 3px rgba(129, 140, 248, .18); flex: none;
  }
  .dot.pass { background: #4ade80; box-shadow: 0 0 0 3px rgba(74, 222, 128, .16); }
  .dot.fail { background: #f87171; box-shadow: 0 0 0 3px rgba(248, 113, 113, .16); }
  .brand {
    font-size: 10px; font-weight: 700; letter-spacing: .13em; text-transform: uppercase;
    color: #a5b4fc; white-space: nowrap;
  }
  .name { font-size: 12px; font-weight: 600; color: #f8fafc; white-space: nowrap; }
  .step { margin-left: auto; font-size: 11px; color: #94a3b8; white-space: nowrap; }
  .track { height: 3px; border-radius: 999px; background: rgba(148, 163, 184, .18); margin: 9px 0 10px; overflow: hidden; }
  .fill { height: 100%; width: 0; border-radius: 999px; background: linear-gradient(90deg, #6366f1, #a78bfa); transition: width .25s ease; }
  .msg { font-size: 13px; line-height: 1.5; color: #e2e8f0; }
  .status { margin-top: 4px; font-size: 11px; color: #94a3b8; min-height: 15px; }
  .status.pass { color: #86efac; }
  .status.fail { color: #fca5a5; }
  .actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 10px; flex-wrap: wrap; }
  button {
    font: inherit; font-size: 12px; font-weight: 600; border-radius: 8px; border: 1px solid transparent;
    padding: 7px 12px; cursor: pointer; color: #fff; background: #1e293b; transition: background .15s ease, opacity .15s ease;
  }
  button:hover { background: #334155; }
  button:disabled { opacity: .4; cursor: not-allowed; }
  .primary { background: #4f46e5; }
  .primary:hover { background: #4338ca; }
  .ghost { background: transparent; border-color: rgba(148, 163, 184, .3); color: #cbd5e1; }
  .ghost:hover { background: rgba(148, 163, 184, .12); }
  .ok { background: #15803d; }
  .ok:hover { background: #166534; }
  .no { background: #b91c1c; }
  .no:hover { background: #991b1b; }
  .link { background: transparent; color: #a5b4fc; padding: 7px 4px; }
  .link:hover { background: transparent; color: #c7d2fe; text-decoration: underline; }
  .running { font-size: 11px; color: #a5b4fc; padding: 7px 2px; }
  .report { font-size: 12px; color: #cbd5e1; line-height: 1.5; }
  .report code { font-family: ui-monospace, monospace; font-size: 11px; color: #a5b4fc; }
  .fatal .msg { color: #fecaca; }
`;

export function mountOverlay(
  walkthrough: Walkthrough,
  onRestart: (index: number) => void,
): OverlayUi {
  const host = document.createElement("div");
  host.id = "orbit-walkthrough-overlay";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>${STYLES}</style>
    <div class="wrap">
      <div class="bar" role="dialog" aria-live="polite" aria-label="Guided walkthrough">
        <div class="top">
          <span class="dot"></span>
          <span class="brand">Walkthrough</span>
          <span class="name"></span>
          <span class="step"></span>
        </div>
        <div class="track"><div class="fill"></div></div>
        <div class="msg" data-testid="wt-narration"></div>
        <div class="status" data-testid="wt-status"></div>
        <div class="actions" data-testid="wt-actions"></div>
      </div>
    </div>`;
  document.body.append(host);

  const $ = <T extends HTMLElement>(selector: string) => root.querySelector(selector) as T;
  const bar = $<HTMLElement>(".bar");
  const dot = $<HTMLElement>(".dot");
  const nameEl = $<HTMLElement>(".name");
  const stepEl = $<HTMLElement>(".step");
  const fill = $<HTMLElement>(".fill");
  const msg = $<HTMLElement>(".msg");
  const status = $<HTMLElement>(".status");
  const actions = $<HTMLElement>(".actions");

  nameEl.textContent = walkthrough.title || walkthrough.name;
  let currentIndex = 0;
  let currentTotal = walkthrough.steps.length;
  let lastResult: StepResult | null = null;

  function button(
    label: string,
    className: string,
    onClick: () => void,
    testId?: string,
  ) {
    const el = document.createElement("button");
    el.type = "button";
    el.textContent = label;
    el.className = className;
    if (testId) el.setAttribute("data-testid", testId);
    el.addEventListener("click", onClick);
    return el;
  }

  function setStatus(text: string, tone: "neutral" | "pass" | "fail" = "neutral") {
    status.textContent = text;
    status.className = `status${tone === "neutral" ? "" : ` ${tone}`}`;
    dot.className = `dot${tone === "neutral" ? "" : ` ${tone}`}`;
  }

  function setProgress(value: number) {
    fill.style.width = `${Math.max(0, Math.min(100, value * 100))}%`;
  }

  function showIdleActions(index: number) {
    actions.replaceChildren();
    if (index > 0) {
      actions.append(
        button(
          "Back",
          "ghost",
          () => {
            actions.replaceChildren();
            msg.textContent = "Restarting from an earlier step…";
            onRestart(index - 1);
          },
          "wt-back",
        ),
      );
    }
    actions.append(
      button(
        "Next",
        "primary",
        () => {
          actions.replaceChildren();
          const running = document.createElement("span");
          running.className = "running";
          running.textContent = "Running step…";
          actions.append(running);
          resolveNext?.();
          resolveNext = null;
        },
        "wt-next",
      ),
    );
  }

  let resolveNext: (() => void) | null = null;
  let resolveVerdict: ((value: { human: "pass" | "fail" }) => void) | null = null;

  return {
    preview(step: Step, index: number, total: number, options) {
      currentIndex = index;
      currentTotal = total;
      stepEl.textContent = `Step ${index + 1} of ${total}`;
      msg.textContent = step.narration;
      setProgress(index / Math.max(1, total));

      if (options.replaying) {
        setStatus("Replaying earlier steps…", "neutral");
      } else if (options.resuming) {
        setStatus("Resuming after navigation…", "neutral");
      } else if (options.fast) {
        setStatus("Fast mode", "neutral");
      } else if (lastResult) {
        setStatus(
          lastResult.auto === "pass"
            ? `Previous step passed${lastResult.human ? ` · judged ${lastResult.human}` : ""}`
            : `Previous step failed: ${lastResult.error ?? "unknown error"}`,
          lastResult.auto === "pass" ? "pass" : "fail",
        );
      } else {
        setStatus("Ready when you are.", "neutral");
      }

      actions.replaceChildren();
      if (options.fast || options.resuming) {
        const running = document.createElement("span");
        running.className = "running";
        running.textContent = options.resuming ? "Checking result…" : "Running automatically…";
        actions.append(running);
      } else {
        showIdleActions(index);
      }
    },

    nextClicked() {
      return new Promise<void>((resolve) => {
        resolveNext = resolve;
      });
    },

    askVerdict(question: string) {
      msg.textContent = question;
      setStatus("Your verdict is required for this step.", "neutral");
      actions.replaceChildren(
        button(
          "Looks right",
          "ok",
          () => {
            actions.replaceChildren();
            resolveVerdict?.({ human: "pass" });
            resolveVerdict = null;
          },
          "wt-verdict-pass",
        ),
        button(
          "Something is wrong",
          "no",
          () => {
            actions.replaceChildren();
            resolveVerdict?.({ human: "fail" });
            resolveVerdict = null;
          },
          "wt-verdict-fail",
        ),
      );
      return new Promise((resolve) => {
        resolveVerdict = resolve;
      });
    },

    showResult(result: StepResult) {
      lastResult = result;
      if (result.auto === "fail") {
        setStatus(`Step failed: ${result.error ?? "unknown error"}`, "fail");
      } else if (result.human === "fail") {
        setStatus("Auto-checks passed, but you marked it wrong.", "fail");
      } else {
        setStatus(
          result.human === "pass" ? "Step passed and judged correct." : "Step passed.",
          "pass",
        );
      }
    },

    showReport(walkthrough, results, reportPath) {
      const summary = summarize(results);
      stepEl.textContent = "Finished";
      setProgress(1);
      setStatus(
        summary.allPassed ? "All steps passed." : `${summary.failed} step(s) need attention.`,
        summary.allPassed ? "pass" : "fail",
      );

      const report = document.createElement("div");
      report.className = "report";
      report.innerHTML = `${summary.passed}/${summary.total} steps passed.${
        reportPath ? ` Saved to <code>${reportPath}</code>.` : ""
      }`;
      msg.replaceChildren(report);
      actions.replaceChildren(
        button(
          "Download report",
          "primary",
          () => downloadReport(walkthrough.name, toMarkdown(walkthrough, results)),
          "wt-download",
        ),
        button("Restart", "ghost", () => onRestart(0), "wt-restart"),
        button(
          "Close",
          "link",
          () => {
            host.remove();
          },
          "wt-close",
        ),
      );
      currentTotal = results.length;
    },
  };
}

export function mountFatal(message: string) {
  const host = document.createElement("div");
  host.id = "orbit-walkthrough-fatal";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>${STYLES}</style>
    <div class="wrap">
      <div class="bar fatal" role="alert">
        <div class="top">
          <span class="dot fail"></span>
          <span class="brand">Walkthrough error</span>
          <span class="step">stopped</span>
        </div>
        <div class="msg" data-testid="wt-fatal"></div>
        <div class="actions">
          <button type="button" class="ghost" data-testid="wt-fatal-close">Close</button>
        </div>
      </div>
    </div>`;
  const msg = root.querySelector(".msg") as HTMLElement;
  msg.textContent = message;
  (root.querySelector("[data-testid='wt-fatal-close']") as HTMLButtonElement).addEventListener(
    "click",
    () => host.remove(),
  );
  document.body.append(host);
}
