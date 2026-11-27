import { downloadReport, summarize, toMarkdown } from "./report";
import type { OverlayUi, Step, StepResult, Walkthrough } from "./types";

const STYLES = `
  :host { all: initial; }
  .wrap {
    pointer-events: none;
    position: fixed;
    inset: auto 0 12px 0;
    display: flex;
    justify-content: center;
    z-index: 2147483647;
    padding: 0 10px;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
  }
  .bar {
    pointer-events: auto;
    width: min(430px, 100%);
    background: rgba(15, 23, 42, .70);
    -webkit-backdrop-filter: blur(18px) saturate(150%);
    backdrop-filter: blur(18px) saturate(150%);
    color: #e2e8f0;
    border: 1px solid rgba(255, 255, 255, .16);
    border-radius: 12px;
    box-shadow: 0 10px 34px rgba(2, 6, 23, .34), inset 0 1px 0 rgba(255, 255, 255, .07);
    padding: 9px 11px 10px;
  }
  .bar.fatal { border-color: rgba(248, 113, 113, .45); }
  .top { display: flex; align-items: center; gap: 7px; }
  .dot {
    width: 6px; height: 6px; border-radius: 999px; background: #818cf8;
    box-shadow: 0 0 0 3px rgba(129, 140, 248, .16); flex: none;
  }
  .dot.pass { background: #4ade80; box-shadow: 0 0 0 3px rgba(74, 222, 128, .14); }
  .dot.fail { background: #f87171; box-shadow: 0 0 0 3px rgba(248, 113, 113, .14); }
  .brand {
    font-size: 9px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase;
    color: #a5b4fc; white-space: nowrap;
  }
  .step { margin-left: auto; font-size: 10px; color: #cbd5e1; white-space: nowrap; }
  .track { height: 3px; border-radius: 999px; background: rgba(148, 163, 184, .2); margin: 6px 0 7px; overflow: hidden; }
  .fill { height: 100%; width: 0; border-radius: 999px; background: linear-gradient(90deg, #6366f1, #a78bfa); transition: width .2s ease; }
  .msg {
    font-size: 12px; line-height: 1.45; color: #e2e8f0;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .status {
    margin-top: 3px; font-size: 10px; color: #94a3b8; min-height: 13px;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .status.pass { color: #86efac; }
  .status.fail { color: #fca5a5; }
  .actions { display: flex; gap: 6px; justify-content: flex-end; margin-top: 7px; flex-wrap: wrap; }
  button {
    font: inherit; font-size: 11px; font-weight: 600; border-radius: 7px; border: 1px solid transparent;
    padding: 5px 9px; cursor: pointer; color: #fff; background: rgba(30, 41, 59, .85);
    transition: background .15s ease, opacity .15s ease;
  }
  button:hover { background: rgba(51, 65, 85, .95); }
  button:disabled { opacity: .4; cursor: not-allowed; }
  .primary { background: #4f46e5; }
  .primary:hover { background: #4338ca; }
  .ghost { background: transparent; border-color: rgba(148, 163, 184, .3); color: #cbd5e1; }
  .ghost:hover { background: rgba(148, 163, 184, .12); }
  .ok { background: #15803d; }
  .ok:hover { background: #166534; }
  .no { background: #b91c1c; }
  .no:hover { background: #991b1b; }
  .link { background: transparent; color: #a5b4fc; padding: 5px 3px; }
  .link:hover { background: transparent; color: #c7d2fe; text-decoration: underline; }
  .running { font-size: 10px; color: #a5b4fc; padding: 5px 2px; }
  .report { font-size: 11px; color: #cbd5e1; }
  .fatal .msg { color: #fecaca; -webkit-line-clamp: 3; }
`;

function short(text: string, limit = 48) {
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

function button(
  root: ShadowRoot,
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
  const dot = $<HTMLElement>(".dot");
  const stepEl = $<HTMLElement>(".step");
  const fill = $<HTMLElement>(".fill");
  const msg = $<HTMLElement>(".msg");
  const status = $<HTMLElement>(".status");
  const actions = $<HTMLElement>(".actions");

  let lastResult: StepResult | null = null;
  let resolveNext: (() => void) | null = null;
  let resolveVerdict: ((value: { human: "pass" | "fail" }) => void) | null = null;

  function setStatus(text: string, tone: "neutral" | "pass" | "fail" = "neutral") {
    status.textContent = text;
    status.className = `status${tone === "neutral" ? "" : ` ${tone}`}`;
    dot.className = `dot${tone === "neutral" ? "" : ` ${tone}`}`;
  }

  function running(text: string) {
    actions.replaceChildren();
    const span = document.createElement("span");
    span.className = "running";
    span.textContent = text;
    actions.append(span);
  }

  function idleActions(index: number) {
    actions.replaceChildren();
    if (index > 0) {
      actions.append(
        button(root, "Back", "ghost", () => {
          running("Restarting…");
          onRestart(index - 1);
        }, "wt-back"),
      );
    }
    actions.append(
      button(root, "Next", "primary", () => {
        running("Working…");
        resolveNext?.();
        resolveNext = null;
      }, "wt-next"),
    );
  }

  return {
    preview(step: Step, index: number, total: number, options) {
      stepEl.textContent = `${index + 1}/${total}`;
      msg.textContent = step.narration;
      fill.style.width = `${Math.max(0, Math.min(100, (index / Math.max(1, total)) * 100))}%`;

      if (options.replaying) setStatus("Replaying…");
      else if (options.resuming) setStatus("Resuming…");
      else if (options.fast) setStatus("");
      else if (lastResult?.auto === "fail") setStatus(`Failed: ${short(lastResult.error ?? "")}`, "fail");
      else if (lastResult?.human === "fail") setStatus("Judged wrong", "fail");
      else if (lastResult) setStatus("Passed", "pass");
      else setStatus("");

      if (options.fast || options.resuming) {
        running(options.resuming ? "Checking…" : "Running…");
      } else {
        idleActions(index);
      }
    },

    nextClicked() {
      return new Promise<void>((resolve) => {
        resolveNext = resolve;
      });
    },

    askVerdict(question: string) {
      msg.textContent = question;
      setStatus("Your call.");
      actions.replaceChildren(
        button(root, "Looks right", "ok", () => {
          actions.replaceChildren();
          resolveVerdict?.({ human: "pass" });
          resolveVerdict = null;
        }, "wt-verdict-pass"),
        button(root, "Wrong", "no", () => {
          actions.replaceChildren();
          resolveVerdict?.({ human: "fail" });
          resolveVerdict = null;
        }, "wt-verdict-fail"),
      );
      return new Promise((resolve) => {
        resolveVerdict = resolve;
      });
    },

    showResult(result: StepResult) {
      lastResult = result;
      if (result.auto === "fail") setStatus(`Failed: ${short(result.error ?? "")}`, "fail");
      else if (result.human === "fail") setStatus("Judged wrong", "fail");
      else setStatus("Passed", "pass");
    },

    showReport(walkthrough, results, _reportPath) {
      const summary = summarize(results);
      stepEl.textContent = "Done";
      fill.style.width = "100%";
      setStatus(summary.allPassed ? "All passed" : `${summary.failed} failed`, summary.allPassed ? "pass" : "fail");

      const report = document.createElement("div");
      report.className = "report";
      report.textContent = `${summary.passed}/${summary.total} passed · report saved`;
      msg.replaceChildren(report);

      actions.replaceChildren(
        button(root, "Download", "primary", () => {
          downloadReport(walkthrough.name, toMarkdown(walkthrough, results));
        }, "wt-download"),
        button(root, "Restart", "ghost", () => onRestart(0), "wt-restart"),
        button(root, "Close", "link", () => host.remove(), "wt-close"),
      );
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
  msg.textContent = short(message, 120);
  (root.querySelector("[data-testid='wt-fatal-close']") as HTMLButtonElement).addEventListener(
    "click",
    () => host.remove(),
  );
  document.body.append(host);
}
