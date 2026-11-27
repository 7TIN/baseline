# Guided Acceptance Walkthroughs: Implementation Guide

*Agent-authored, human-gated verification for live web apps. November 27, 2026.*

## 1. What we're building

Agents can build and run a web app, but a human still has to click through it to trust it. A guided acceptance walkthrough flips that. The agent writes a walkthrough file while it builds a feature. A runner inside the live site performs every step in front of you (highlighting the element, typing, clicking, navigating), and you only press Next and judge the result.

Design principles:

- **Steps are data, not code.** The agent emits a JSON file. The runner is written once.
- **Targets come from the codebase, not vision.** The agent adds `data-testid` attributes while building and references them, so nothing is guessed from pixels.
- **Real user paths.** Clicks and typing go through real DOM events with an actionability check, so a covered or disabled button fails the way it would for a user.
- **Auto-checks plus human verdicts.** Each step can assert what a machine can check, and ask you about what only a human can judge.
- **Setup is part of the walkthrough.** Real test accounts and data are seeded first, so you start at the interesting part.

## 2. Architecture

| Piece | Job |
| --- | --- |
| Walkthrough file | `public/walkthroughs/<name>.json`: ordered steps the agent writes |
| Runner | In-page engine: find target, check it is actionable, perform, assert |
| Overlay | Shadow DOM bar with narration, Next, Back and verdict buttons |
| State store | `sessionStorage`, so progress survives page navigation and reloads |
| Seed endpoint | Dev-only API that creates the test user and data, and logs in |
| Reporter | Collects per-step results and exports a markdown report |
| Authoring rules | A section in `AGENTS.md` telling the agent how to write walkthroughs |
| Validator (optional) | Headless fast run for CI or the agent's self-check |

Flow: the agent builds the feature and adds test ids, then writes the walkthrough JSON, then validates it headlessly. You open `/?walkthrough=name`, the runner seeds data and logs in, you press Next once per step, and you get a report at the end.

## 3. Project layout

Paths assume a Next.js App Router project. Adapt them to your setup.

```
src/walkthrough/
  types.ts      step and state types
  dom.ts        find target, actionability, real events
  store.ts      sessionStorage state
  runner.ts     perform, assert, drive loop, restart
  overlay.ts    Shadow DOM UI
  report.ts     markdown report
  index.ts      boot()
src/app/walkthrough-mount.tsx
src/app/api/dev/seed/route.ts
public/walkthroughs/create-project.json
scripts/validate-walkthrough.ts
AGENTS.md       authoring rules section
```

## 4. Step schema (`types.ts`)

```ts
export type Expect =
  | { type: 'visible'; target: string }
  | { type: 'hidden'; target: string }
  | { type: 'text'; target: string; contains: string }
  | { type: 'value'; target: string; equals: string }
  | { type: 'url'; contains: string }
  | { type: 'api'; urlContains: string; status: number };

export interface Step {
  id: string;
  narration: string;                       // shown to the human before the step runs
  action: 'goto' | 'click' | 'fill' | 'press' | 'wait' | 'note';
  target?: string;                         // data-testid value
  value?: string;                          // text to type, key name, or URL for goto
  expect?: Expect[];                       // automatic assertions
  judge?: string;                          // question for the human, e.g. 'Does the card look right?'
}

export interface Walkthrough {
  name: string;
  start?: string;                          // URL to begin from, defaults to '/'
  setup?: { seed: string; user: string };  // passed to the seed endpoint
  steps: Step[];
}

export interface StepResult {
  stepId: string;
  auto: 'pass' | 'fail';
  error?: string;
  human?: 'pass' | 'fail';
}

export interface RunState {
  name: string;
  index: number;                           // current step
  pending: string | null;                  // step started but not yet verified (survives navigation)
  mode: 'guided' | 'validate';
  fastUntil: number;                       // steps before this index run automatically (restart replay)
  results: StepResult[];
}
```

## 5. Example walkthrough

`public/walkthroughs/create-project.json`:

```json
{
  "name": "create-project",
  "start": "/projects",
  "setup": { "seed": "empty-workspace", "user": "qa-user@example.test" },
  "steps": [
    { "id": "open-dialog", "narration": "Open the New Project dialog.", "action": "click", "target": "projects-new-button", "expect": [{ "type": "visible", "target": "project-form" }] },
    { "id": "type-name", "narration": "Type a project name.", "action": "fill", "target": "project-name-input", "value": "Atlas", "expect": [{ "type": "value", "target": "project-name-input", "equals": "Atlas" }] },
    { "id": "submit", "narration": "Submit the form.", "action": "click", "target": "project-create-button", "expect": [{ "type": "url", "contains": "/projects/" }, { "type": "api", "urlContains": "/api/projects", "status": 201 }], "judge": "Does the new project page show the name Atlas?" }
  ]
}
```

## 6. DOM layer (`dom.ts`)

This is where the real-user behavior lives.

```ts
export const q = (id: string) =>
  document.querySelector<HTMLElement>(`[data-testid='${id}']`);

export async function waitFor<T>(fn: () => T | null | undefined | false, ms = 5000): Promise<T> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = fn();
    if (v) return v;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('Timed out waiting for condition');
}

// Returns a problem description, or null if a real user could click this element.
export function actionable(el: HTMLElement): string | null {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return 'element has no size';
  if ((el as HTMLButtonElement).disabled) return 'element is disabled';
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  if (!hit || !(el === hit || el.contains(hit))) return 'covered by another element';
  return null;
}

export async function highlight(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const ring = document.createElement('div');
  ring.style.cssText = `position:fixed;left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px;border:3px solid #4f46e5;border-radius:10px;pointer-events:none;z-index:2147483646`;
  document.body.append(ring);
  await new Promise((res) => setTimeout(res, 600));
  ring.remove();
}

export function realClick(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, view: window };
  for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    el.dispatchEvent(t.startsWith('pointer') ? new PointerEvent(t, init) : new MouseEvent(t, init));
  }
}

// React tracks input values, so a plain `el.value = x` does not fire onChange.
// Use the native setter, then dispatch input events.
export async function typeInto(el: HTMLElement, text: string, delay: number) {
  const input = el as HTMLInputElement | HTMLTextAreaElement;
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
  input.focus();
  for (let i = 0; i <= text.length; i++) {
    setValue.call(input, text.slice(0, i));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    if (delay) await new Promise((r) => setTimeout(r, delay));
  }
  input.dispatchEvent(new Event('change', { bubbles: true }));
}
```

The `actionable` check is what stops this from being a cheat. Calling `el.click()` on a button hidden under a modal would succeed silently. Checking `elementFromPoint` makes the walkthrough fail the way a user would.

## 7. State and runner

### `store.ts`

```ts
import type { RunState } from './types';

const KEY = 'wt:state';
export const load = (): RunState | null => {
  try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return null; }
};
export const save = (s: RunState) => sessionStorage.setItem(KEY, JSON.stringify(s));
export const clear = () => sessionStorage.removeItem(KEY);
```

### `runner.ts`

The key trick is the `pending` marker. A click can navigate away, which destroys the page and the running script. The runner marks the step as pending before acting. When the new page boots and finds `pending` equal to the current step, it skips the action and only runs the expectations.

```ts
import { q, waitFor, actionable, highlight, realClick, typeInto } from './dom';
import { load, save, clear } from './store';
import type { Expect, Step, StepResult, RunState, Walkthrough } from './types';

// --- fetch log, so 'api' expectations work (persisted across navigations) ---
const LOG = 'wt:calls';
const loadCalls = (): { url: string; status: number }[] => {
  try { return JSON.parse(sessionStorage.getItem(LOG) || '[]'); } catch { return []; }
};
export function installFetchLog() {
  const orig = window.fetch;
  window.fetch = async (...args) => {
    const res = await orig(...args);
    const url = args[0] instanceof Request ? args[0].url : String(args[0]);
    sessionStorage.setItem(LOG, JSON.stringify([...loadCalls(), { url, status: res.status }].slice(-50)));
    return res;
  };
}

async function check(e: Expect): Promise<string | null> {
  try {
    switch (e.type) {
      case 'visible': await waitFor(() => q(e.target)); break;
      case 'hidden': await waitFor(() => !q(e.target)); break;
      case 'text': await waitFor(() => q(e.target)?.textContent?.includes(e.contains)); break;
      case 'value': await waitFor(() => (q(e.target) as HTMLInputElement | null)?.value === e.equals); break;
      case 'url': await waitFor(() => location.href.includes(e.contains)); break;
      case 'api': await waitFor(() => loadCalls().some((c) => c.url.includes(e.urlContains) && c.status === e.status)); break;
    }
    return null;
  } catch {
    return `Expectation failed: ${JSON.stringify(e)}`;
  }
}

async function perform(step: Step, fast: boolean) {
  if (step.action === 'goto') {
    location.assign(step.value!);
    await new Promise((r) => setTimeout(r, 3000)); // the page unloads here; the next page resumes
    return;
  }
  if (step.action === 'wait' || step.action === 'note') return;
  const el = await waitFor(() => (step.target ? q(step.target) : null));
  el.scrollIntoView({ block: 'center', inline: 'center' });
  if (!fast) await highlight(el);
  const problem = actionable(el);
  if (problem) throw new Error(`${step.target}: ${problem}`);
  if (step.action === 'click') realClick(el);
  if (step.action === 'fill') await typeInto(el, step.value ?? '', fast ? 0 : 40);
  if (step.action === 'press') el.dispatchEvent(new KeyboardEvent('keydown', { key: step.value, bubbles: true }));
}

async function runStep(step: Step, st: RunState, fast: boolean): Promise<StepResult> {
  const result: StepResult = { stepId: step.id, auto: 'pass' };
  try {
    if (st.pending !== step.id) {
      st.pending = step.id;
      save(st); // mark BEFORE acting, because a click may navigate away
      await perform(step, fast);
    }
    for (const e of step.expect ?? []) {
      const err = await check(e);
      if (err) { result.auto = 'fail'; result.error = err; break; }
    }
  } catch (err) {
    result.auto = 'fail';
    result.error = err instanceof Error ? err.message : String(err);
  }
  st.pending = null;
  return result;
}

export interface Ui {
  preview(step: Step, i: number, n: number): void;
  nextClicked(): Promise<void>;
  askVerdict(question: string): Promise<{ human: 'pass' | 'fail' }>;
  showResult(r: StepResult): void;
  showReport(results: StepResult[]): void;
}

export async function drive(w: Walkthrough, st: RunState, ui: Ui) {
  while (st.index < w.steps.length) {
    const step = w.steps[st.index];
    const fast = st.mode === 'validate' || st.index < st.fastUntil;
    const resuming = st.pending === step.id; // came back from a navigation
    ui.preview(step, st.index, w.steps.length);
    if (!fast && !resuming) await ui.nextClicked();
    const result = await runStep(step, st, fast);
    if (!fast && step.judge) Object.assign(result, await ui.askVerdict(step.judge));
    if (fast && st.mode === 'guided' && result.auto === 'fail') st.fastUntil = 0; // stop replaying, hand control back
    st.results.push(result);
    ui.showResult(result);
    st.index++;
    save(st);
  }
  (window as any).__walkthroughResults = st.results; // read by the headless validator
  ui.showReport(st.results);
  clear();
}

async function seed(w: Walkthrough) {
  if (!w.setup) return;
  const res = await fetch('/api/dev/seed', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(w.setup),
  });
  if (!res.ok) throw new Error('Seed failed: ' + res.status);
}

export async function startRun(w: Walkthrough, mode: RunState['mode']) {
  await seed(w);
  save({ name: w.name, index: 0, pending: null, mode, fastUntil: 0, results: [] });
}

// Back / restart from step n: reseed, then silently replay steps 0..n-1.
export async function restartFrom(w: Walkthrough, n: number) {
  await seed(w);
  save({ name: w.name, index: 0, pending: null, mode: 'guided', fastUntil: Math.max(0, n), results: [] });
  location.assign(w.start ?? '/');
}
```

Why restart instead of undo: app state cannot rewind. Reseeding and replaying steps 0 to n-1 in fast mode gets you to the same state reliably, then control returns to you at step n. If a replayed step fails, replay stops there and you take over.

## 8. Overlay (`overlay.ts`)

Shadow DOM keeps your app's CSS from touching the bar, and the bar's CSS from touching your app.

```ts
import type { Step, StepResult } from './types';
import { toMarkdown, download } from './report';
import type { Walkthrough } from './types';

export function mountOverlay(w: Walkthrough, onRestart: (n: number) => void) {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:auto 0 16px 0;display:flex;justify-content:center;z-index:2147483647;pointer-events:none';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      .bar{pointer-events:auto;font:14px system-ui;background:#111;color:#fff;border-radius:12px;padding:12px 16px;display:flex;gap:12px;align-items:center;max-width:720px;box-shadow:0 8px 30px #0008}
      .txt{flex:1}.meta{opacity:.7;font-size:12px;margin-bottom:2px}
      button{font:inherit;border:0;border-radius:8px;padding:8px 14px;cursor:pointer;color:#fff}
      .next{background:#4f46e5}.ok{background:#16a34a}.no{background:#dc2626}.ghost{background:#333}
      .fail{color:#f87171}.pass{color:#4ade80}
    </style>
    <div class='bar'>
      <div class='txt'><div class='meta'></div><div class='msg'></div></div>
      <div class='actions'></div>
    </div>`;
  document.body.append(host);

  const $ = (s: string) => root.querySelector(s) as HTMLElement;
  const btn = (label: string, cls: string, onClick: () => void) => {
    const b = document.createElement('button');
    b.textContent = label; b.className = cls; b.onclick = onClick;
    return b;
  };
  let cur = 0;
  let last = '';

  return {
    preview(step: Step, i: number, n: number) {
      cur = i;
      $('.meta').textContent = `Step ${i + 1} of ${n}${last ? ' | ' + last : ''}`;
      $('.msg').textContent = step.narration;
    },
    nextClicked: () => new Promise<void>((resolve) => {
      $('.actions').replaceChildren(
        btn('Back', 'ghost', () => onRestart(cur - 1)),
        btn('Next', 'next', () => { $('.actions').replaceChildren(); resolve(); }),
      );
    }),
    askVerdict: (question: string) => new Promise<{ human: 'pass' | 'fail' }>((resolve) => {
      $('.msg').textContent = question;
      $('.actions').replaceChildren(
        btn('Looks right', 'ok', () => resolve({ human: 'pass' })),
        btn('Wrong', 'no', () => resolve({ human: 'fail' })),
      );
    }),
    showResult(r: StepResult) {
      last = r.auto === 'pass' ? 'previous step passed' : 'previous step FAILED: ' + r.error;
    },
    showReport(results: StepResult[]) {
      $('.meta').textContent = 'Walkthrough finished';
      $('.msg').textContent = results.some((r) => r.auto === 'fail' || r.human === 'fail') ? 'Some steps failed. Report downloaded.' : 'All steps passed. Report downloaded.';
      $('.actions').replaceChildren();
      download(`walkthrough-${w.name}.md`, toMarkdown(w, results));
    },
  };
}
```

### `report.ts`

```ts
import type { StepResult, Walkthrough } from './types';

export function toMarkdown(w: Walkthrough, results: StepResult[]): string {
  const rows = results.map((r) => `| ${r.stepId} | ${r.auto} | ${r.human ?? '-'} | ${r.error ?? ''} |`);
  return ['# Walkthrough: ' + w.name, '', '| Step | Auto | Human | Error |', '|---|---|---|---|', ...rows].join('\n');
}

export function download(name: string, text: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
  a.download = name;
  a.click();
}
```

## 9. Boot and mount

### `index.ts`

```ts
import { load } from './store';
import { drive, installFetchLog, restartFrom, startRun } from './runner';
import { mountOverlay } from './overlay';
import type { Walkthrough } from './types';

const fetchWalkthrough = async (name: string): Promise<Walkthrough> =>
  (await fetch(`/walkthroughs/${name}.json`)).json();

export async function boot() {
  const params = new URLSearchParams(location.search);
  const wanted = params.get('walkthrough');
  let st = load();
  if (wanted && st?.name !== wanted) {
    await startRun(await fetchWalkthrough(wanted), params.get('fast') === '1' ? 'validate' : 'guided');
    st = load();
  }
  if (!st) return;
  const w = await fetchWalkthrough(st.name);
  installFetchLog();
  const ui = mountOverlay(w, (n) => restartFrom(w, n));
  await drive(w, st, ui);
}
```

### `src/app/walkthrough-mount.tsx`

```tsx
'use client';
import { useEffect } from 'react';

export function WalkthroughMount() {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_WALKTHROUGH !== '1') return;
    import('../walkthrough').then((m) => m.boot());
  }, []);
  return null;
}
```

Render `<WalkthroughMount />` once in the root layout. Because of the env check and the dynamic import, the walkthrough code is not loaded unless `NEXT_PUBLIC_WALKTHROUGH=1`. Set it only in your dev or staging environment.

## 10. Seeding, auth and checkpoints

```ts
// src/app/api/dev/seed/route.ts
import { NextResponse } from 'next/server';

export async function POST(req: Request) {
  if (process.env.NODE_ENV === 'production' || process.env.NEXT_PUBLIC_WALKTHROUGH !== '1') {
    return new NextResponse('Not found', { status: 404 });
  }
  const { seed, user } = await req.json();
  // 1. Reset the database for this scenario (or reset to a saved branch, see below)
  // 2. Create the real test user and related data through your normal services
  // 3. Create a session the same way your login does and set its cookie
  const res = NextResponse.json({ ok: true });
  // res.cookies.set(...your session cookie...)
  return res;
}
```

Guidelines:

- Use your real signup and login code paths for the test user, not a mock. The point is to exercise the real app with real accounts.
- Name scenarios (`empty-workspace`, `workspace-with-5-projects`) so several walkthroughs can share a seed.
- With a branching database such as Neon, create one branch per scenario once, and make the seed endpoint reset to that branch instead of rebuilding data. That makes Restart nearly instant and keeps replays deterministic.
- Never enable this endpoint in production, and only load walkthrough files from your own repo, because a walkthrough can click anything the logged-in user can.

## 11. Agent authoring workflow

The runner is only as good as the walkthroughs the agent writes. Put this in `AGENTS.md` (or your Claude Code project instructions):

```
## Walkthroughs
When you finish a user-facing feature:
1. Every interactive element you add or touch gets a data-testid named area-thing-action, for example project-create-button.
2. Write public/walkthroughs/<feature>.json covering the main path and one failure path. One feature per file, 5 to 15 steps.
3. Only use targets that exist in the code you just wrote. Grep for each testid before using it.
4. Add expect entries for everything a machine can check (visible, text, value, url, api). Add judge only where a human must look.
5. Run npm run walkthrough:validate and fix every failure.
6. Tell the user the URL to open: /?walkthrough=<feature>
```

### Headless validator

This is the one place Playwright earns its keep. The agent runs the whole walkthrough in fast mode before you ever see it, so you only get walkthroughs that already work.

```ts
// scripts/validate-walkthrough.ts
import { chromium } from 'playwright';

const [name, base = 'http://localhost:3000'] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${base}/?walkthrough=${name}&fast=1`);
await page.waitForFunction(() => (window as any).__walkthroughResults, null, { timeout: 120000 });
const results = await page.evaluate(() => (window as any).__walkthroughResults);
await browser.close();

const failed = results.filter((r: any) => r.auto === 'fail');
console.log(failed.length ? failed : 'All steps passed');
process.exit(failed.length ? 1 : 0);
```

Add `"walkthrough:validate": "tsx scripts/validate-walkthrough.ts"` to `package.json`. The dev server must run with `NEXT_PUBLIC_WALKTHROUGH=1`.

## 12. Optional: UI SDK driver

Vercel's UI SDK (beta) has an agent bridge, `createAgent()` from `@ui-sdk/react/agent`, with `snapshot()` (structured state of every UI SDK component), `act()` (call a component action by label or ref) and `query()` (list options in a Select or Combobox). This is based on its current docs, so check them before relying on any API detail.

It fits in two places, and only for UI built with UI SDK components:

- **Assertions.** Add an expectation type that reads state instead of the DOM, for example `agent.snapshot().find((c) => c.label === 'Project name')?.value === 'Atlas'`. This is more robust than reading `input.value` or text content.
- **A second driver.** Allow `target` to be `{ label: 'Project name' }` with `driver: 'uisdk'`, and perform it with `agent.act({ steps: [{ ref: step.target.label, action: 'setValue', args: [step.value] }] })`. Check `result.ok` and throw `result.error` on failure.

Keep the DOM driver as the default for acceptance. `act` calls the component's API, so it will not catch a button that is covered or unclickable for a real user. Use it where labels are cleaner than test ids, or where a component is awkward to drive with raw events (popups, comboboxes, date pickers).

## 13. Known limits

- **Synthetic events are not trusted events.** They cannot open file pickers, use the clipboard, trigger `:hover` styles, or pass browser-level checks. For those steps, use a `note` step and have the human do it.
- **Cross-origin flows** (OAuth popups, payment pages) cannot be driven from inside your page. Stub them in the seed, or hand those steps to the human.
- **Multi-tab flows** are out of reach for an in-page runner. If you need them, drive with Playwright instead.
- **Drift.** When the UI changes, walkthroughs break. The rule that the agent updates the walkthrough in the same change as the UI, plus the headless validator in CI, is what keeps them alive.
- **Visual judgment stays human.** That is by design: the `judge` field is where you spend your attention.
- **This guide's code is an untested skeleton.** Milestone 1 below is where it gets run for the first time.

## 14. Build order

1. **Runner core.** `dom.ts`, `runner.ts` with `click` and `fill`, and a minimal overlay with Next. Run it on one real page with a hard-coded walkthrough.
2. **Navigation.** The `pending` marker and `sessionStorage` state, tested with a step that navigates to another page.
3. **Assertions and report.** All `expect` types, the fetch log, `judge` verdicts and the markdown report.
4. **Seed and auth.** The seed endpoint, `setup` in the walkthrough, and Restart with fast replay.
5. **Agent loop.** The `AGENTS.md` section, test id conventions, the headless validator and the npm script. Have the agent write a walkthrough for a feature it just built, and check how often it passes on the first run.
6. **UI SDK adapter (optional).** Snapshot-based assertions first, then the `act` driver for components that need it.

A good first target is one feature in one of your own apps with a login, a form and a result page. That covers all the moving parts in the smallest walkthrough.
