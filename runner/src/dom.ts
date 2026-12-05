import type { Locator } from "./types";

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
    element.hasAttribute("data-walkthrough-highlight") ||
    element.closest("[data-walkthrough-highlight]") !== null
  );
}

function normalizeText(value: string) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function textOf(el: Element | null | undefined) {
  return normalizeText(el?.textContent ?? "");
}

function allElements(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>("*")).filter(
    (el) => !isWalkthroughChrome(el),
  );
}

function pickElement(elements: Iterable<HTMLElement>): HTMLElement | null {
  const list = Array.from(elements).filter(
    (el) => el.isConnected && !isWalkthroughChrome(el),
  );
  if (list.length === 0) return null;
  return list.find((el) => isVisible(el)) ?? list[0] ?? null;
}

function referencedText(el: Element) {
  const labelledBy = el.getAttribute("aria-labelledby");
  if (!labelledBy) return "";
  return labelledBy
    .split(/\s+/)
    .map((id) => textOf(document.getElementById(id)))
    .filter(Boolean)
    .join(" ");
}

/** Text that supplies the accessible name for a form control, if any. */
function labelTextForControl(el: Element) {
  const ariaLabel = normalizeText(el.getAttribute("aria-label") ?? "");
  if (ariaLabel) return ariaLabel;

  const labelledBy = referencedText(el);
  if (labelledBy) return labelledBy;

  const id = el.id;
  if (id) {
    const label = Array.from(document.querySelectorAll<HTMLLabelElement>("label")).find(
      (candidate) => candidate.htmlFor === id,
    );
    const fromFor = textOf(label);
    if (fromFor) return fromFor;
  }

  return textOf(el.closest("label"));
}

function accessibleName(el: HTMLElement) {
  const ariaLabel = normalizeText(el.getAttribute("aria-label") ?? "");
  if (ariaLabel) return ariaLabel;

  const labelledBy = referencedText(el);
  if (labelledBy) return labelledBy;

  if (el instanceof HTMLInputElement) {
    const type = (el.type || "text").toLowerCase();
    if (type === "image") {
      const alt = normalizeText(el.alt ?? "");
      if (alt) return alt;
    }
    if (type === "button" || type === "submit" || type === "reset") {
      const value = normalizeText(el.value ?? "");
      if (value) return value;
    }
  }

  if (el instanceof HTMLImageElement) {
    const alt = normalizeText(el.alt ?? "");
    if (alt) return alt;
  }

  const labelText = labelTextForControl(el);
  if (labelText) return labelText;

  return normalizeText(el.textContent ?? "");
}

function implicitRole(el: HTMLElement): string | null {
  const explicit = el.getAttribute("role")?.trim().split(/\s+/)[0];
  if (explicit) return explicit.toLowerCase();

  switch (el.tagName) {
    case "BUTTON":
      return "button";
    case "A":
      return el.hasAttribute("href") ? "link" : null;
    case "TEXTAREA":
      return "textbox";
    case "SELECT":
      return (el as HTMLSelectElement).multiple || (el as HTMLSelectElement).size > 1
        ? "listbox"
        : "combobox";
    case "IMG":
      return normalizeText(el.getAttribute("alt") ?? "") ? "img" : null;
    case "H1":
    case "H2":
    case "H3":
    case "H4":
    case "H5":
    case "H6":
      return "heading";
    case "UL":
    case "OL":
      return "list";
    case "LI":
      return "listitem";
    case "NAV":
      return "navigation";
    case "MAIN":
      return "main";
    case "HEADER":
      return "banner";
    case "FOOTER":
      return "contentinfo";
    case "ASIDE":
      return "complementary";
    case "ARTICLE":
      return "article";
    case "TABLE":
      return "table";
    case "FORM":
      return "form";
    case "SECTION":
      return accessibleName(el) ? "region" : null;
    case "DIALOG":
      return "dialog";
    case "PROGRESS":
      return "progressbar";
    case "HR":
      return "separator";
    case "FIGURE":
      return "figure";
    case "FIELDSET":
      return "group";
    case "INPUT": {
      const input = el as HTMLInputElement;
      const type = (input.type || "text").toLowerCase();
      switch (type) {
        case "button":
        case "submit":
        case "reset":
        case "image":
          return "button";
        case "checkbox":
          return "checkbox";
        case "radio":
          return "radio";
        case "range":
          return "slider";
        case "number":
          return "spinbutton";
        case "search":
          return "searchbox";
        default:
          return "textbox";
      }
    }
    default:
      return null;
  }
}

function resolveByRole(role: string, name?: string) {
  const wantedRole = role.trim().toLowerCase();
  const wantedName = name ? normalizeText(name) : "";
  const matches = allElements().filter((el) => {
    if (implicitRole(el) !== wantedRole) return false;
    if (!wantedName) return true;
    return accessibleName(el).includes(wantedName);
  });
  return pickElement(matches);
}

function isFormControl(el: HTMLElement) {
  return (
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLSelectElement ||
    el.isContentEditable
  );
}

function resolveByLabel(value: string) {
  const needle = normalizeText(value);
  if (!needle) return null;

  const controls = allElements().filter(isFormControl);
  const matches = controls.filter((el) => labelTextForControl(el).includes(needle));
  const exact = matches.filter((el) => labelTextForControl(el) === needle);
  const control = pickElement(exact.length > 0 ? exact : matches);
  if (control) return control;

  const labels = Array.from(document.querySelectorAll<HTMLElement>("label")).filter((el) =>
    textOf(el).includes(needle),
  );
  return pickElement(labels);
}

function resolveByText(value: string) {
  const needle = normalizeText(value);
  if (!needle) return null;

  const candidates = allElements().filter((el) => textOf(el).includes(needle));
  if (candidates.length === 0) return null;

  const candidateSet = new Set<HTMLElement>(candidates);
  const leafMost = candidates.filter(
    (el) => !Array.from(el.querySelectorAll("*")).some((child) => candidateSet.has(child as HTMLElement)),
  );
  const pool = leafMost.length > 0 ? leafMost : candidates;

  const sorted = [...pool].sort((a, b) => {
    const aText = textOf(a);
    const bText = textOf(b);
    const aExact = aText === needle ? 0 : 1;
    const bExact = bText === needle ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    return aText.length - bText.length;
  });

  return sorted.find((el) => isVisible(el)) ?? sorted[0] ?? null;
}

function resolveByCss(value: string) {
  try {
    return pickElement(document.querySelectorAll<HTMLElement>(value));
  } catch {
    return null;
  }
}

export function resolveLocator(locator: Locator): HTMLElement | null {
  switch (locator.by) {
    case "testid":
      return q(locator.value);
    case "css":
      return resolveByCss(locator.value);
    case "role":
      return resolveByRole(locator.role, locator.name);
    case "label":
      return resolveByLabel(locator.value);
    case "text":
      return resolveByText(locator.value);
  }
}

/**
 * Resolves a step/expectation target. An explicit `locator` wins; otherwise a
 * string `target` is treated as a data-testid (the legacy behaviour).
 */
export function resolveTarget(
  target: string | undefined,
  locator: Locator | undefined,
): HTMLElement | null {
  if (locator) return resolveLocator(locator);
  return target ? q(target) : null;
}

export function describeLocator(locator: Locator) {
  switch (locator.by) {
    case "testid":
      return `data-testid "${locator.value}"`;
    case "role":
      return locator.name
        ? `role "${locator.role}" named "${locator.name}"`
        : `role "${locator.role}"`;
    case "label":
      return `label "${locator.value}"`;
    case "text":
      return `text "${locator.value}"`;
    case "css":
      return `css "${locator.value}"`;
  }
}

export function describeTarget(target: string | undefined, locator: Locator | undefined) {
  if (locator) return describeLocator(locator);
  return target ? `data-testid "${target}"` : "no target";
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
    tag.setAttribute("data-walkthrough-highlight", "1");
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
