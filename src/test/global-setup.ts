/**
 * Renders the real homepage once per run and writes it where the jsdom element
 * tests read it (FIXTURE_PATH, git-ignored), so that markup can never be stale.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import { FIXTURE_PATH } from "./fixture-path.ts";
import { SERVERS } from "./fixtures.ts";
import { bodyOf, renderHome } from "./render-home.ts";

export default async function setup(): Promise<void> {
  mkdirSync(dirname(FIXTURE_PATH), { recursive: true });
  writeFileSync(FIXTURE_PATH, bodyOf(await renderHome(SERVERS)));
}
