# Guided Acceptance Walkthroughs — Orbit demo

An implementation of agent-authored, human-gated verification for a live web app.

The walkthrough runner is **not part of the Next.js app**. It is a standalone browser bundle that a small companion proxy injects into every HTML response. The demo app stays clean; the agent writes only JSON walkthrough files and `data-testid` attributes.

## Architecture

```
                         ┌──────────────────────────────────────────┐
   human / agent  ──────▶ │  injecting proxy  (localhost:4000)        │
   browser               │                                          │
                         │  • forwards everything to :3000           │
                         │  • injects <script> into HTML responses   │
                         │  • /walkthroughs/*.json                   │
                         │  • POST /api/dev/seed                     │
                         │  • POST /api/walkthrough/report           │
                         └───────────────┬────────────────────────────┘
                                         │
                         ┌───────────────▼────────────────────────────┐
                         │  Next.js demo  (localhost:3000)             │
                         │  Orbit: auth, projects, clients, tickets,    │
                         │  settings. No runner code in this folder.   │
                         └──────────────────────────────────────────────┘

   runner/src/*.ts  ──Bun.build──▶  proxy/public/walkthrough.js
   walkthroughs/*.json  ─────────▶  served by the proxy
   reports/*.md         ◀─────────  saved by the proxy at the end of a run
```

Why a proxy:

- No browser extension, no userscript manager, no permission to touch your browser.
- No change to the demo's source for loading the runner.
- Works in any browser, including through a tunnel.
- The agent's hidden Playwright browser uses the same proxy, so human mode and agent mode exercise identical code.

## Getting started

```bash
bun install                       # root scripts + Playwright
cd demo && bun install            # demo dependencies
cd .. && bunx playwright install chromium   # once, for the headless validator
bun run dev                       # builds runner, starts :3000 and :4000
```

Open <http://localhost:4000>. The proxy also exposes <http://localhost:4000/__walkthrough/health>.

## Human mode

Open a walkthrough URL and press **Next** once per step. The runner highlights the target, performs a real click/typing/select, waits, and checks machine-verifiable assertions. Where only a human can judge, it asks **Looks right** / **Something is wrong**.

```
http://localhost:4000/?walkthrough=create-project
http://localhost:4000/?walkthrough=create-ticket
http://localhost:4000/?walkthrough=onboard-client
http://localhost:4000/?walkthrough=signup
http://localhost:4000/?walkthrough=login-flow
http://localhost:4000/?walkthrough=update-settings
```

At the end, the report is downloaded and also saved under `reports/`. **Back** and **Restart** reseed the scenario and silently replay earlier steps so app state is deterministic.

## Agent mode (sandboxed browser)

The agent does not need a visible browser. It runs the same runner headlessly through the proxy:

```bash
bun run validate create-project       # one walkthrough
bun run validate:all                  # every walkthrough
```

Each run writes to `artifacts/<name>/`:

| File | Purpose |
| --- | --- |
| `video/` | Full browser recording |
| `trace.zip` | Playwright trace for step-by-step inspection |
| `step-NN-<id>.png` | Screenshot as each step begins |
| `final.png` | Final screen |
| `results.json` | Per-step auto/human results, errors, console errors |

The validator exits non-zero on any failed step, so a walkthrough never reaches you unless it already passed in the agent's browser.

If the agent's sandbox also hosts the app and you want to watch live, expose port 4000 through a tunnel (Cloudflare Tunnel, ngrok, Codespaces forwarding) and open the tunnel URL yourself. Proxy injection needs no extension, so this works without any extra setup.

## Demo features

| Flow | Pages | Walkthrough |
| --- | --- | --- |
| Auth | `/login`, `/signup` | `login-flow`, `signup` |
| Projects | list, 3-step wizard, detail + status | `create-project` |
| Clients | list, 2-step onboarding, detail + activate | `onboard-client` |
| Tickets | list with filters, create, detail, replies, resolve | `create-ticket` |
| Settings | profile, notifications, password | `update-settings` |

Seed scenarios (called by `/api/dev/seed`):

- `empty-workspace` — user only
- `clients-only` — three clients, no projects or tickets
- `workspace-with-data` — clients, projects, tickets, activity

Seeded login: `qa-user@example.test` / `demo1234`. Add `"logout": true` to `setup` to start signed out.

## Commands

| Command | What it does |
| --- | --- |
| `bun run dev` | Build the runner, then start the demo and proxy |
| `bun run dev:demo` | Demo only (`localhost:3000`) |
| `bun run dev:proxy` | Proxy only, with watch mode |
| `bun run build:runner` | Rebuild `proxy/public/walkthrough.js` |
| `bun run typecheck` | Type-check runner, proxy/scripts, and demo |
| `bun run validate <name> [baseUrl]` | Headless validation with artifacts |
| `bun run validate:all` | Validate every walkthrough |
| `bun run --cwd demo lint` | Lint the demo app |

## Known limits

- Synthetic events are not trusted browser events: file pickers, clipboard, hover styles and browser-level checks need a `note` step for a human.
- Cross-origin and multi-tab flows cannot be driven from an in-page runner; stub them in the seed or use Playwright directly.
- Walkthroughs drift when UI changes. `AGENTS.md` requires the agent to update the walkthrough in the same change as the UI, and `validate:all` is the guard.
- Local storage uses `demo/data/db.json`, reset on every seed. With `DATABASE_URL`, the same `Database` document is stored in a Postgres `orbit_state` table as JSONB and that file is not used.
- `.aikya/` contains the W6 preview contract. `.aikya/preview.yml` declares `database.required: true`; `bun run --cwd demo db:migrate` creates `orbit_state`, and `bun run --cwd demo db:seed` writes `workspace-with-data`. The `POST /api/dev/seed` endpoint still resets the row on every Restart.
