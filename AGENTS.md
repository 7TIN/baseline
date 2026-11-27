# AGENTS.md

Instructions for agents working on this repository.

## Hard constraints

1. **Never put runner code inside `demo/`.** The Next.js app is the subject under test. The runner lives in `runner/`, is bundled to `proxy/public/walkthrough.js`, and is injected by `proxy/src/server.ts`.
2. **Do not branch and do not push.** Commit on `main` only. Make one commit per meaningful milestone (feature, fix, phase). Split a large feature into several coherent commits rather than one huge one.
3. **Do not commit generated output.** `proxy/public/walkthrough.js`, `reports/`, `artifacts/`, `demo/data/db.json`, and `demo/.next` are ignored.
4. **Never override the commit author or committer.** Do not pass `git -c user.name=... -c user.email=...`, and do not set `GIT_AUTHOR_*` / `GIT_COMMITTER_*`. Every commit must be authored and committed as the repository user's configured git identity. Do not add `Co-authored-by` trailers unless explicitly asked.

## When you finish a user-facing feature

1. Every interactive element you add or touch gets a stable `data-testid` named `area-thing-action`, e.g. `project-create-button`, `ticket-status-resolved`, `settings-profile-save`.
2. Write `walkthroughs/<feature>.json` covering the main path and at least one failure/validation path. One feature per file, 5–15 steps.
3. Use only targets that exist in the code you just wrote. Search for each test id before using it.
4. Add `expect` entries for everything a machine can check:
   - `visible`, `hidden`, `text`, `value`, `checked`, `url`, `api`
   - `api` can include `status` and `method`.
   - `timeoutMs` can be set per expectation (default 60s, covering cold Turbopack compilation).
5. Add `judge` only when a human must look at pixels or make a product decision.
6. Choose a seed scenario in `setup`: `empty-workspace`, `clients-only`, or `workspace-with-data`. Use `"logout": true` for signup/login flows.
7. Set `start` to the route the walkthrough should begin from. The proxy seeds, logs in, then navigates there.
8. Run `bun run build:runner` if you changed `runner/`, then `bun run validate <name>` and fix every failure. The demo and proxy must be running (`bun run dev`).
9. Update the walkthrough in the same commit as any UI change that affects its targets or text.

## Workflow notes

- The runner waits for React to bind to a target before acting, so clicks do not land on unhydrated server HTML.
- Full page navigations are supported: the runner saves a `pending` marker before acting, and the new page resumes with assertions only.
- Reports are saved by the proxy to `reports/<name>-<timestamp>.md` and `.json`. The headless validator writes `artifacts/<name>/` with video, trace, per-step screenshots and `results.json`.
- When reviewing an agent-mode failure, open `artifacts/<name>/trace.zip` in the Playwright trace viewer before changing the app. The failure may be a bad walkthrough, not a bad feature.
- For steps involving file pickers, clipboard, hover-only state, OAuth popups or multiple tabs, use `action: "note"` and hand the step to the human.

## Commit style

```
feat(demo): add ticket workflow and settings forms
feat(runner): wait for React hydration before acting
fix(proxy): carry walkthrough query through redirects
feat(walkthroughs): add create-ticket scenario
docs: document proxy injection and agent mode
```
