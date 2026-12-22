/**
 * The rows server-row.astro rendered for the fixture servers, by id.
 */
import { readFileSync } from "node:fs";

import { FIXTURE_PATH } from "./fixture-path.ts";
import { fragmentOf } from "./html.ts";

export function fixtureRows(): Map<string, HTMLElement> {
  const rows = fragmentOf(readFileSync(FIXTURE_PATH, "utf8")).querySelectorAll<HTMLElement>("[data-id]");
  return new Map([...rows].map((row) => [String(row.dataset.id), row]));
}
