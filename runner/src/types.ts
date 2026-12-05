export type Action =
  | "goto"
  | "click"
  | "fill"
  | "select"
  | "press"
  | "wait"
  | "note";

/**
 * How to find an element when a stable `data-testid` is not available.
 *
 * - `testid`: element with `data-testid={value}` (same as a legacy string target)
 * - `role`: element whose ARIA role (explicit or implicit) equals `role`;
 *   when `name` is set it must appear in the accessible name (case-insensitive)
 * - `label`: form control associated with a `<label>`, `aria-label`, or
 *   `aria-labelledby` whose text contains `value` (case-insensitive)
 * - `text`: leaf-most element whose text content contains `value`
 *   (case-insensitive, whitespace-normalized)
 * - `css`: first match for `document.querySelector(value)`
 */
export type Locator =
  | { by: "testid"; value: string }
  | { by: "role"; role: string; name?: string }
  | { by: "label"; value: string }
  | { by: "text"; value: string }
  | { by: "css"; value: string };

/**
 * Reference to an element in a target-bearing expectation. Exactly one of the
 * two forms is used in practice: the legacy `target` string (a data-testid), or
 * a `locator`. When both are present the runner resolves `locator` first.
 */
export type TargetRef =
  | { target: string; locator?: Locator }
  | { target?: string; locator: Locator };

interface ExpectBase {
  /** Override the default wait budget for this assertion. */
  timeoutMs?: number;
}

export type Expect =
  | ({ type: "visible" } & TargetRef & ExpectBase)
  | ({ type: "hidden" } & TargetRef & ExpectBase)
  | ({ type: "text"; contains: string } & TargetRef & ExpectBase)
  | ({ type: "value"; equals: string } & TargetRef & ExpectBase)
  | ({ type: "checked"; equals: boolean } & TargetRef & ExpectBase)
  | ({ type: "url"; contains: string } & ExpectBase)
  | ({ type: "api"; urlContains: string; status: number; method?: string } & ExpectBase);

export interface Step {
  id: string;
  narration: string;
  action: Action;
  /**
   * Legacy data-testid of the element to act on. Ignored when `locator` is set.
   * Prefer `locator` for apps that do not expose data-testid attributes.
   */
  target?: string;
  /** Locator for the element to act on. Takes precedence over `target`. */
  locator?: Locator;
  /** Text to type, option value to select, key to press, or URL for goto. */
  value?: string;
  /** Milliseconds for the wait action. */
  ms?: number;
  expect?: Expect[];
  /** A question only a human can answer. */
  judge?: string;
}

export interface Setup {
  seed: string;
  user: string;
  /** Seed without creating a session (for signup / login walkthroughs). */
  logout?: boolean;
}

export interface Walkthrough {
  name: string;
  title?: string;
  description?: string;
  /** Path to begin from. Defaults to "/". */
  start?: string;
  setup?: Setup;
  steps: Step[];
}

export interface StepResult {
  stepId: string;
  auto: "pass" | "fail";
  error?: string;
  human?: "pass" | "fail";
  durationMs?: number;
  at?: string;
}

export interface RunState {
  name: string;
  index: number;
  /** Step that started but has not finished (survives a navigation). */
  pending: string | null;
  mode: "guided" | "validate";
  /** Steps below this index replay automatically after a restart. */
  fastUntil: number;
  results: StepResult[];
  startedAt: number;
}

export interface OverlayUi {
  preview(
    step: Step,
    index: number,
    total: number,
    options: { fast: boolean; replaying: boolean; resuming: boolean },
  ): void;
  nextClicked(): Promise<void>;
  askVerdict(question: string): Promise<{ human: "pass" | "fail" }>;
  showResult(result: StepResult): void;
  showReport(walkthrough: Walkthrough, results: StepResult[], reportPath?: string): void;
}

declare global {
  interface Window {
    __WT_BOOT__?: { walkthrough?: string | null; fast?: boolean };
    __walkthroughResults?: StepResult[];
    __walkthroughDone?: boolean;
    __walkthroughError?: string;
    __walkthroughProgress?: {
      index: number;
      total: number;
      stepId: string | null;
      status: "running" | "done" | "failed";
    };
    __orbitWalkthroughBooted?: boolean;
    __orbitFetchLogInstalled?: boolean;
  }
}
