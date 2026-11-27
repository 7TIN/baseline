export type Action =
  | "goto"
  | "click"
  | "fill"
  | "select"
  | "press"
  | "wait"
  | "note";

interface ExpectBase {
  /** Override the default wait budget for this assertion. */
  timeoutMs?: number;
}

export type Expect =
  | ({ type: "visible"; target: string } & ExpectBase)
  | ({ type: "hidden"; target: string } & ExpectBase)
  | ({ type: "text"; target: string; contains: string } & ExpectBase)
  | ({ type: "value"; target: string; equals: string } & ExpectBase)
  | ({ type: "checked"; target: string; equals: boolean } & ExpectBase)
  | ({ type: "url"; contains: string } & ExpectBase)
  | ({ type: "api"; urlContains: string; status: number; method?: string } & ExpectBase);

export interface Step {
  id: string;
  narration: string;
  action: Action;
  /** data-testid of the element to act on. */
  target?: string;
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
