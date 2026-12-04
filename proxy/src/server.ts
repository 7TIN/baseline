import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { SESSION_COOKIE, seedDatabase } from "../../demo/src/lib/db";

const PORT = Number(process.env.PROXY_PORT ?? 4000);
const UPSTREAM = (process.env.DEMO_ORIGIN ?? "http://localhost:3000").replace(/\/$/, "");
const PROXY_ORIGIN = (process.env.PROXY_ORIGIN ?? `http://localhost:${PORT}`).replace(/\/$/, "");
const UPSTREAM_WS = UPSTREAM.replace(/^http/, "ws");

const ROOT = path.resolve(import.meta.dir, "..", "..");
const WALKTHROUGHS_DIR = path.join(ROOT, "walkthroughs");
const REPORTS_DIR = path.join(ROOT, "reports");
const RUNNER_FILE = path.join(ROOT, "proxy", "public", "walkthrough.js");

const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HOP_HEADERS = new Set([
  "content-length",
  "content-encoding",
  "transfer-encoding",
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "upgrade",
]);

interface SocketData {
  target: string;
  queue: (string | ArrayBuffer | Uint8Array)[];
  upstream?: WebSocket;
}

function socketPayload(value: string | ArrayBuffer | Uint8Array): string | ArrayBuffer {
  if (typeof value === "string") return value;
  if (value instanceof ArrayBuffer) return value;
  return value.buffer.slice(
    value.byteOffset,
    value.byteOffset + value.byteLength,
  ) as ArrayBuffer;
}

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function fileResponse(file: string, type: string, status = 200) {
  if (!existsSync(file)) {
    return new Response(`Not found: ${path.basename(file)}`, {
      status: 404,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return new Response(Bun.file(file), {
    status,
    headers: { "content-type": type, "cache-control": "no-store" },
  });
}

function injectRunner(html: string, url: URL) {
  const config = {
    walkthrough: url.searchParams.get("walkthrough"),
    fast: url.searchParams.get("fast") === "1",
  };
  const tag = [
    "<!-- orbit walkthrough runner (injected by proxy) -->",
    `<script>window.__WT_BOOT__=${JSON.stringify(config)};</script>`,
    '<script src="/__walkthrough/walkthrough.js" defer></script>',
  ].join("");
  const index = html.toLowerCase().lastIndexOf("</body>");
  if (index >= 0) return html.slice(0, index) + tag + html.slice(index);
  return html + tag;
}

function rewriteLocation(location: string, incoming: URL) {
  try {
    const target = new URL(location, incoming);
    const upstreamUrl = new URL(UPSTREAM);
    const loopbackPort =
      (target.hostname === "localhost" || target.hostname === "127.0.0.1") &&
      target.port === upstreamUrl.port;

    if (target.host === upstreamUrl.host || loopbackPort) {
      return PROXY_ORIGIN + target.pathname + target.search + target.hash;
    }
  } catch {
    // A relative or malformed Location is passed through unchanged.
  }
  return location;
}

function carryWalkthroughParams(location: string, incoming: URL) {
  const walkthrough = incoming.searchParams.get("walkthrough");
  if (!walkthrough) return location;
  try {
    // Resolve against the public origin: inside a sandbox the internal host is
    // not reachable from the reviewer's browser.
    const target = new URL(location, PROXY_ORIGIN);
    target.searchParams.set("walkthrough", walkthrough);
    if (incoming.searchParams.get("fast") === "1") {
      target.searchParams.set("fast", "1");
    }
    if (target.origin === new URL(PROXY_ORIGIN).origin) {
      return target.pathname + target.search + target.hash;
    }
    return target.toString();
  } catch {
    return location;
  }
}

async function proxyHttp(req: Request, url: URL): Promise<Response> {
  const target = new URL(url.pathname + url.search, UPSTREAM);
  const headers = new Headers(req.headers);
  headers.delete("host");
  headers.delete("accept-encoding");
  headers.delete("content-length");
  headers.set("accept-encoding", "identity");

  const init: RequestInit = {
    method: req.method,
    headers,
    redirect: "manual",
  };

  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = await req.arrayBuffer();
  }

  let upstream: Response;
  try {
    upstream = await fetch(target, init);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return new Response(
      `<!doctype html><html><body style="font-family:system-ui;padding:40px;background:#f5f6fa;color:#0f172a">
        <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px">
          <p style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#4f46e5;font-weight:700">Orbit proxy</p>
          <h1 style="font-size:24px;margin:8px 0">The demo app is not reachable</h1>
          <p style="color:#64748b;font-size:14px;line-height:1.6">Tried <code>${UPSTREAM}</code>. Start it with <code>bun run dev:demo</code>, then refresh.</p>
          <pre style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;overflow:auto;font-size:12px">${message}</pre>
        </div>
      </body></html>`,
      {
        status: 502,
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
      },
    );
  }

  const out = new Headers();
  upstream.headers.forEach((value, key) => {
    if (!HOP_HEADERS.has(key.toLowerCase())) out.append(key, value);
  });

  const cookies = (upstream.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie?.();
  if (cookies && cookies.length > 0) {
    out.delete("set-cookie");
    for (const cookie of cookies) out.append("set-cookie", cookie);
  }

  const location = out.get("location");
  if (location) {
    out.set("location", carryWalkthroughParams(rewriteLocation(location, url), url));
  }

  const contentType = upstream.headers.get("content-type") ?? "";
  if (contentType.includes("text/html")) {
    const html = await upstream.text();
    out.delete("content-length");
    out.set("cache-control", "no-store");
    return new Response(injectRunner(html, url), {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: out,
    });
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: out,
  });
}

async function handleSeed(req: Request) {
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const body = (await req.json().catch(() => null)) as
    | { seed?: string; user?: string; logout?: boolean }
    | null;

  if (!body || typeof body.user !== "string" || !body.user.includes("@")) {
    return json({ error: "A seed scenario and a test user email are required." }, 400);
  }

  try {
    const result = await seedDatabase({
      seed: body.seed,
      user: body.user,
      logout: Boolean(body.logout),
    });

    const response = json({
      ok: true,
      seed: result.seed,
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
      },
    });

    if (result.token) {
      response.headers.append(
        "set-cookie",
        `${SESSION_COOKIE}=${result.token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800`,
      );
    }

    return response;
  } catch (error) {
    return json(
      { error: error instanceof Error ? error.message : "Seed failed." },
      500,
    );
  }
}

async function handleReport(req: Request) {
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const body = (await req.json().catch(() => null)) as
    | { name?: string; markdown?: string; results?: unknown; url?: string }
    | null;

  if (!body?.name || !body.markdown) {
    return json({ error: "A walkthrough name and markdown report are required." }, 400);
  }

  const safeName = body.name.replace(/[^a-z0-9_-]/gi, "-").slice(0, 80) || "walkthrough";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const base = `${safeName}-${stamp}`;

  try {
    mkdirSync(REPORTS_DIR, { recursive: true });
    writeFileSync(path.join(REPORTS_DIR, `${base}.md`), body.markdown, "utf8");
    writeFileSync(
      path.join(REPORTS_DIR, `${base}.json`),
      JSON.stringify(
        {
          name: body.name,
          url: body.url,
          results: body.results,
          generatedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
      "utf8",
    );
    return json({ ok: true, path: `reports/${base}.md` });
  } catch (error) {
    return json(
      { error: error instanceof Error ? error.message : "Could not save the report." },
      500,
    );
  }
}

const server = Bun.serve<SocketData>({
  port: PORT,
  hostname: "0.0.0.0",
  async fetch(req, server) {
    const url = new URL(req.url);

    if (url.pathname === "/__walkthrough/walkthrough.js") {
      return fileResponse(RUNNER_FILE, "application/javascript; charset=utf-8");
    }

    if (url.pathname === "/__walkthrough/health") {
      const walkthroughs = existsSync(WALKTHROUGHS_DIR)
        ? readdirSafe(WALKTHROUGHS_DIR).filter((file) => file.endsWith(".json"))
        : [];
      return json({
        ok: true,
        proxy: PROXY_ORIGIN,
        bind: "0.0.0.0",
        upstream: UPSTREAM,
        runner: existsSync(RUNNER_FILE),
        walkthroughs,
      });
    }

    if (url.pathname.startsWith("/walkthroughs/")) {
      const name = url.pathname.slice("/walkthroughs/".length).replace(/\.json$/, "");
      if (!NAME_RE.test(name)) return json({ error: "Invalid walkthrough name." }, 400);
      return fileResponse(
        path.join(WALKTHROUGHS_DIR, `${name}.json`),
        "application/json; charset=utf-8",
      );
    }

    if (url.pathname === "/api/dev/seed") {
      return handleSeed(req);
    }

    if (url.pathname === "/api/walkthrough/report") {
      return handleReport(req);
    }

    if (req.headers.get("upgrade")?.toLowerCase() === "websocket") {
      const upgraded = server.upgrade(req, {
        data: {
          target: UPSTREAM_WS + url.pathname + url.search,
          queue: [],
        },
      });
      if (upgraded) return undefined;
      return new Response("WebSocket upgrade failed.", { status: 500 });
    }

    return proxyHttp(req, url);
  },
  websocket: {
    open(ws) {
      const data = ws.data;
      const upstream = new WebSocket(data.target);
      data.upstream = upstream;

      upstream.onopen = () => {
        for (const message of data.queue) upstream.send(socketPayload(message));
        data.queue.length = 0;
      };
      upstream.onmessage = (event) => {
        try {
          ws.send(event.data);
        } catch {
          // The browser socket may already be closed.
        }
      };
      upstream.onclose = () => {
        try {
          ws.close();
        } catch {
          // Already closed.
        }
      };
      upstream.onerror = () => {
        try {
          ws.close();
        } catch {
          // Already closed.
        }
      };
    },
    message(ws, message) {
      const data = ws.data;
      if (data.upstream && data.upstream.readyState === WebSocket.OPEN) {
        data.upstream.send(socketPayload(message));
      } else {
        data.queue.push(message);
      }
    },
    close(ws) {
      ws.data.upstream?.close();
    },
  },
});

function readdirSafe(dir: string) {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}

console.log("");
console.log("  Orbit walkthrough proxy");
console.log(`  proxy        ${PROXY_ORIGIN}`);
console.log(`  demo         ${UPSTREAM}`);
console.log(`  runner       ${RUNNER_FILE}`);
console.log(`  walkthroughs ${WALKTHROUGHS_DIR}`);
console.log("");
console.log(`  Open ${PROXY_ORIGIN}/?walkthrough=create-project`);
console.log(`  Health ${PROXY_ORIGIN}/__walkthrough/health`);
console.log("");
