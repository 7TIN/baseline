import type { RunState } from "./types";

const STATE_KEY = "wt:state:v1";
const CALLS_KEY = "wt:calls:v1";
const FINAL_KEY = "wt:final:v1";

export function load(): RunState | null {
  try {
    const raw = sessionStorage.getItem(STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RunState;
    if (!parsed || typeof parsed.name !== "string" || !Array.isArray(parsed.results)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function save(state: RunState) {
  sessionStorage.setItem(STATE_KEY, JSON.stringify(state));
}

export function clear() {
  sessionStorage.removeItem(STATE_KEY);
}

/** Final results survive any navigation that happens right after a run ends. */
export function saveFinal(name: string, results: RunState["results"]) {
  sessionStorage.setItem(FINAL_KEY, JSON.stringify({ name, results }));
}

export function loadFinal(): { name: string; results: RunState["results"] } | null {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(FINAL_KEY) || "null");
    if (!parsed || typeof parsed.name !== "string" || !Array.isArray(parsed.results)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface FetchCall {
  url: string;
  method: string;
  status: number;
  at: number;
}

export function loadCalls(): FetchCall[] {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(CALLS_KEY) || "[]") as FetchCall[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordCall(call: FetchCall) {
  const calls = [...loadCalls(), call].slice(-80);
  sessionStorage.setItem(CALLS_KEY, JSON.stringify(calls));
}
