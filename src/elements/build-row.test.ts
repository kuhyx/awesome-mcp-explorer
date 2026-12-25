import { describe, expect, it } from "vitest";

import { fixtureRows } from "../test/fixture-rows.ts";
import { facts, makeServer, SERVERS } from "../test/fixtures.ts";
import { fragmentOf } from "../test/html.ts";
import { buildRow } from "./build-row.ts";

/**
 * Tags, sorted attributes and trimmed text: what a row is, minus whitespace.
 */
function shape(node: Node): unknown {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent?.trim();
  const element = node as Element;
  element.normalize();
  return [
    element.localName,
    [...element.attributes]
      .map(({ name, value }) => `${name}=${name === "class" ? value.trim() : value}`)
      .toSorted((a, b) => a.localeCompare(b)),
    [...element.childNodes].map((child) => shape(child)).filter((child) => child !== ""),
  ];
}

describe("buildRow", () => {
  it.each(SERVERS.map((server) => [server.id, server] as const))(
    "builds the same row as server-row.astro for %s",
    (id, server) => {
      expect(shape(buildRow(server, document))).toStrictEqual(shape(fixtureRows().get(id)!));
    },
  );

  it("handles a partly graded archived server", () => {
    const row = buildRow(
      makeServer({ gh: facts({ archived: true }), glama: { license: "A" }, official: true }),
      document,
    );

    expect(row.className).toBe("row row-archived card");
    expect(row.querySelector('[aria-label="quality: not graded"]')).not.toBeNull();
    expect(fragmentOf(row.outerHTML).querySelector(".pill-dead")).not.toBeNull();
  });
});
