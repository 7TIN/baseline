export function q(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-testid='${cssEscape(id)}']`);
}

function cssEscape(value: string) {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/['\\]/g, "\\$&");
}

function isWalkthroughChrome(element: Element) {
  if (!(element instanceof HTMLElement)) return false;
  return (
    element.id === "orbit-walkthrough-overlay" ||
    element.id === "orbit-walkthrough-fatal" ||
    element.hasAttribute("data-walkthrough-highlight")
  );
}

export function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export async function waitFor<T>(
  fn: () => T | null | undefined | false,
  timeoutMs = 15000,
  intervalMs = 60,
): Promise<T> {
  const end = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < end) {
    try {
      const value = fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await sleep(intervalMs);
  }
  throw new Error(
    `Timed out after ${timeoutMs}ms waiting for condition${lastError ? `: ${String(lastError)}` : ""}`,
  );
}

/**
 * React attaches internal properties to DOM nodes when it hydrates. Waiting for
 * one of them prevents synthetic clicks from landing on server HTML before the
 * handlers exist (which would otherwise trigger a plain anchor navigation).
 */
export function hasReactBinding(el: Element): boolean {
  return Object.keys(el).some(
    (key) =>
      key.startsWith("__reactFiber$") ||
      key.startsWith("__reactProps$") ||
      key.startsWith("__reactEvents$"),
  );
}

export function isVisible(el: HTMLElement | null): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  const style = getComputedStyle(el);
  return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}

export function actionable(el: HTMLElement): string | null {
  if (!el.isConnected) return "element is no longer in the document";
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return "element has no size";

  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") return "element is hidden";
  if (style.pointerEvents === "none") return "element does not accept pointer events";

  const disabled = el as HTMLElement & { disabled?: boolean; readOnly?: boolean };
  if (disabled.disabled) return "element is disabled";
  if (el.getAttribute("aria-disabled") === "true") return "element is aria-disabled";

  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  if (x < 0 || y < 0 || x > window.innerWidth || y > window.innerHeight) {
    return "element is outside the viewport";
  }

  // The guided overlay is fixed near the bottom of the viewport. Its own bar
  // must not count as a real obstruction, and the runner clicks the target by
  // dispatching events on it rather than through screen coordinates.
  const hit = document
    .elementsFromPoint(x, y)
    .find((candidate) => !isWalkthroughChrome(candidate));

  if (!hit) return "element is outside the viewport";
  if (!(el === hit || el.contains(hit))) return "element is covered by another element";
  return null;
}

export async function highlight(el: HTMLElement, label?: string) {
  const rect = el.getBoundingClientRect();
  const ring = document.createElement("div");
  ring.setAttribute("data-walkthrough-highlight", "1");
  ring.style.cssText = [
    "position:fixed",
    `left:${rect.left - 6}px`,
    `top:${rect.top - 6}px`,
    `width:${rect.width + 12}px`,
    `height:${rect.height + 12}px`,
    "border:3px solid #6366f1",
    "border-radius:10px",
    "box-shadow:0 0 0 4px rgba(99,102,241,.18),0 8px 24px rgba(15,23,42,.18)",
    "pointer-events:none",
    "z-index:2147483645",
    "transition:opacity .2s ease",
  ].join(";");
  document.body.append(ring);

  if (label) {
    const tag = document.createElement("div");
    tag.textContent = label;
    tag.style.cssText = [
      "position:fixed",
      `left:${rect.left - 6}px`,
      `top:${Math.max(8, rect.top - 34)}px`,
      "background:#4f46e5",
      "color:#fff",
      "font:600 11px/1 system-ui,sans-serif",
      "padding:7px 9px",
      "border-radius:7px",
      "pointer-events:none",
      "z-index:2147483645",
      "box-shadow:0 4px 14px rgba(79,70,229,.35)",
    ].join(";");
    document.body.append(tag);
    await sleep(650);
    tag.remove();
  } else {
    await sleep(550);
  }

  ring.style.opacity = "0";
  await sleep(180);
  ring.remove();
}

export function realClick(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  const init: MouseEventInit = {
    bubbles: true,
    cancelable: true,
    composed: true,
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2,
    view: window,
    button: 0,
  };

  el.dispatchEvent(new PointerEvent("pointerdown", { ...init, pointerId: 1, isPrimary: true }));
  el.dispatchEvent(new MouseEvent("mousedown", init));
  el.dispatchEvent(new PointerEvent("pointerup", { ...init, pointerId: 1, isPrimary: true }));
  el.dispatchEvent(new MouseEvent("mouseup", init));
  el.dispatchEvent(new MouseEvent("click", init));
}

/**
 * React tracks input values internally, so assigning `el.value` directly does
 * not fire onChange. Use the native setter and dispatch input events.
 */
export async function typeInto(el: HTMLElement, text: string, delay = 0) {
  const input = el as HTMLInputElement | HTMLTextAreaElement;
  if (input.readOnly) throw new Error("element is read-only");
  const proto =
    input instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setValue = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (!setValue) throw new Error("could not resolve native value setter");

  input.focus();
  for (let index = 0; index <= text.length; index++) {
    setValue.call(input, text.slice(0, index));
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (delay > 0) await sleep(delay);
  }
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

export async function selectValue(el: HTMLElement, value: string) {
  const select = el as HTMLSelectElement;
  if (select.tagName !== "SELECT") throw new Error("target is not a <select>");
  if (select.disabled) throw new Error("select is disabled");

  const setValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
  if (!setValue) throw new Error("could not resolve native select setter");
  setValue.call(select, value);
  select.dispatchEvent(new Event("input", { bubbles: true }));
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

export function pressKey(el: HTMLElement, key: string) {
  const init: KeyboardEventInit = {
    key,
    code: key,
    bubbles: true,
    cancelable: true,
    composed: true,
  };
  el.dispatchEvent(new KeyboardEvent("keydown", init));
  el.dispatchEvent(new KeyboardEvent("keypress", init));
  el.dispatchEvent(new KeyboardEvent("keyup", init));

  // Synthetic keydown does not run the browser's default Enter-to-submit
  // behavior, so submit the form explicitly after the real events.
  if (key === "Enter") {
    const form = (el as HTMLInputElement).form;
    if (form) form.requestSubmit();
  }
}

export function scrollTo(el: HTMLElement) {
  el.scrollIntoView({ block: "center", inline: "center", behavior: "auto" });
}
