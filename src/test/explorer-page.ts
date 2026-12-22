import type { RangeSliderElement } from "@kuhyx/web-ui/range-slider";

/**
What the `<server-explorer>` tests read off the mounted page.
*/
import { screen } from "@testing-library/dom";

export const DEFAULT_ORDER = [
  "acme/ddd-server",
  "acme/ccc-server",
  "acme/aaa-server",
  "acme/bbb-server",
  "acme/eee-server",
];

export function visibleIds(): string[] {
  return [...document.querySelectorAll<HTMLElement>(".row:not([hidden])")].map(
    (row) => row.dataset.id ?? "",
  );
}

export function status(): string {
  return document.querySelector(".count")?.textContent.trim() ?? "";
}

export function search(): string {
  return globalThis.location.search;
}

export function tri(name: string): HTMLButtonElement {
  return screen.getByRole("button", { name });
}

export function aaa(): HTMLElement {
  return document.querySelector<HTMLElement>('[data-action="toggle-aaa"]')!;
}

export function slider(label: string): RangeSliderElement {
  const element = document.querySelector<RangeSliderElement>(`range-slider[label="${CSS.escape(label)}"]`);
  if (element === null) throw new Error(`no ${label} slider`);
  return element;
}
