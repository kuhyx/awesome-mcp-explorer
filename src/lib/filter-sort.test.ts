import { describe, expect, it } from "vitest";

import { facts, filter, server } from "../test/filter-sort-fixtures.ts";
import { DEFAULT_FILTER, isFilterActive, passesFilters, passesTri } from "./filter-sort.ts";

describe("passesTri", () => {
  it("passes everything when neutral", () => {
    expect(passesTri(["a"], { excludes: [], includes: [] })).toBe(true);
  });

  it("requires an overlap with a non-empty allowlist", () => {
    expect(passesTri(["a"], { excludes: [], includes: ["a"] })).toBe(true);
    expect(passesTri(["b"], { excludes: [], includes: ["a"] })).toBe(false);
  });

  it("rejects any overlap with the denylist", () => {
    expect(passesTri(["a"], { excludes: ["a"], includes: [] })).toBe(false);
  });

  it("applies the denylist after the allowlist", () => {
    expect(passesTri(["a", "b"], { excludes: ["b"], includes: ["a"] })).toBe(false);
  });

  it("fails an allowlist but passes a denylist when the server has no values", () => {
    // Matches dufs-cloud's reading of extensionless files: nothing counts as
    // "not X", but cannot satisfy "must be X".
    expect(passesTri([], { excludes: [], includes: ["a"] })).toBe(false);
    expect(passesTri([], { excludes: ["a"], includes: [] })).toBe(true);
  });
});

describe("isFilterActive", () => {
  it("is false for the default", () => {
    expect(isFilterActive(DEFAULT_FILTER)).toBe(false);
  });

  it("is true once anything is set", () => {
    expect(isFilterActive(filter({ tripleA: true }))).toBe(true);
    expect(isFilterActive(filter({ query: "x" }))).toBe(true);
  });
});

describe("passesFilters", () => {
  it("passes an unfiltered server", () => {
    expect(passesFilters(server(), DEFAULT_FILTER)).toBe(true);
  });

  it("searches the id and the description", () => {
    expect(passesFilters(server(), filter({ query: "acme" }))).toBe(true);
    expect(passesFilters(server(), filter({ query: "server" }))).toBe(true);
    expect(passesFilters(server(), filter({ query: "zzz" }))).toBe(false);
  });

  it("filters on official", () => {
    expect(passesFilters(server(), filter({ official: true }))).toBe(false);
    expect(passesFilters(server({ official: true }), filter({ official: true }))).toBe(
      true,
    );
  });

  it("filters on language, scope, os and category", () => {
    const f = filter({
      categories: { excludes: [], includes: ["Databases"] },
      languages: { excludes: [], includes: ["typescript"] },
      os: { excludes: [], includes: ["linux"] },
      scope: { excludes: [], includes: ["cloud"] },
    });
    expect(passesFilters(server(), f)).toBe(true);
    expect(passesFilters(server({ languages: ["rust"] }), f)).toBe(false);
    expect(passesFilters(server({ scope: ["local"] }), f)).toBe(false);
    expect(passesFilters(server({ os: ["macos"] }), f)).toBe(false);
    expect(passesFilters(server({ categories: ["Search"] }), f)).toBe(false);
  });

  it("filters on inferred cost and rate limiting", () => {
    const paid = server({ cost: { source: "inferred", value: "likely-paid" } });
    expect(passesFilters(paid, filter({ cost: { excludes: [], includes: ["likely-paid"] } }))).toBe(true);
    expect(passesFilters(paid, filter({ cost: { excludes: [], includes: ["likely-free"] } }))).toBe(false);

    const limited = server({ rateLimited: { source: "override", value: "yes" } });
    expect(passesFilters(limited, filter({ rateLimited: { excludes: [], includes: ["yes"] } }))).toBe(true);
    expect(passesFilters(limited, filter({ rateLimited: { excludes: [], includes: ["no"] } }))).toBe(false);
  });

  it("accepts several cost values at once", () => {
    // The common case: roughly half the list is cost-unknown, so "free OR
    // unknown" is what you actually want to ask for.
    const both = { excludes: [], includes: ["likely-free", "unknown"] } as const;
    const free = server({ cost: { source: "inferred", value: "likely-free" } });
    const unknown = server({ cost: { source: "inferred", value: "unknown" } });
    const paid = server({ cost: { source: "inferred", value: "likely-paid" } });
    expect(passesFilters(free, filter({ cost: both }))).toBe(true);
    expect(passesFilters(unknown, filter({ cost: both }))).toBe(true);
    expect(passesFilters(paid, filter({ cost: both }))).toBe(false);
  });

  it("excludes a cost value", () => {
    const notPaid = { excludes: ["likely-paid"], includes: [] } as const;
    const paid = server({ cost: { source: "inferred", value: "likely-paid" } });
    const free = server({ cost: { source: "inferred", value: "likely-free" } });
    expect(passesFilters(paid, filter({ cost: notPaid }))).toBe(false);
    expect(passesFilters(free, filter({ cost: notPaid }))).toBe(true);
  });
});

describe("passesFilters on grades", () => {
  it("keeps a triple-A server", () => {
    expect(passesFilters(server(), filter({ tripleA: true }))).toBe(true);
  });

  it("drops a server with a B on any axis", () => {
    const b = server({ glama: { license: "A", maintenance: "A", quality: "B" } });
    expect(passesFilters(b, filter({ tripleA: true }))).toBe(false);
  });

  it("drops a partially graded server from triple-A", () => {
    // The real mcp-atlassian shape: quality never graded.
    const partial = server({ glama: { license: "A", maintenance: "C" } });
    expect(passesFilters(partial, filter({ tripleA: true }))).toBe(false);
  });

  it("drops an unindexed server from triple-A", () => {
    expect(passesFilters(server({ glama: null }), filter({ tripleA: true }))).toBe(
      false,
    );
  });

  it("filters on grade coverage", () => {
    expect(passesFilters(server(), filter({ gradeCoverage: "graded-all" }))).toBe(true);
    expect(
      passesFilters(server({ glama: null }), filter({ gradeCoverage: "not-indexed" })),
    ).toBe(true);
    expect(
      passesFilters(server({ glama: null }), filter({ gradeCoverage: "graded-all" })),
    ).toBe(false);
  });

  it("applies a per-axis minimum grade", () => {
    const b = server({ glama: { license: "A", maintenance: "A", quality: "B" } });
    expect(passesFilters(b, filter({ minGrades: { quality: "B" } }))).toBe(true);
    expect(passesFilters(b, filter({ minGrades: { quality: "A" } }))).toBe(false);
  });

  it("never lets an ungraded axis clear a minimum bar", () => {
    const partial = server({ glama: { license: "A", maintenance: "C" } });
    expect(passesFilters(partial, filter({ minGrades: { quality: "F" } }))).toBe(false);
  });
});

describe("passesFilters on github facts", () => {
  it("filters on foss", () => {
    expect(passesFilters(server(), filter({ foss: { excludes: [], includes: ["yes"] } }))).toBe(true);
    expect(passesFilters(server(), filter({ foss: { excludes: [], includes: ["no"] } }))).toBe(false);
  });

  it("accepts FOSS or unclear together", () => {
    const both = { excludes: [], includes: ["yes", "unknown"] } as const;
    const unclear = server({ gh: facts({ isFoss: "unknown" }) });
    const proprietary = server({ gh: facts({ isFoss: "no" }) });
    expect(passesFilters(server(), filter({ foss: both }))).toBe(true);
    expect(passesFilters(unclear, filter({ foss: both }))).toBe(true);
    expect(passesFilters(proprietary, filter({ foss: both }))).toBe(false);
  });

  it("drops a repo with no github data from a licence allowlist", () => {
    const gone = server({ gh: null });
    expect(passesFilters(gone, filter({ foss: { excludes: [], includes: ["yes"] } }))).toBe(false);
    // ...but a denylist keeps it: "not proprietary" is true of an unknown.
    expect(
      passesFilters(gone, filter({ foss: { excludes: ["no"], includes: [] } })),
    ).toBe(true);
  });

  it("hides archived repos only when asked", () => {
    const dead = server({ gh: facts({ archived: true }) });
    expect(passesFilters(dead, DEFAULT_FILTER)).toBe(true);
    expect(passesFilters(dead, filter({ hideArchived: true }))).toBe(false);
  });

  it("filters on a star range", () => {
    expect(passesFilters(server(), filter({ minStars: 50 }))).toBe(true);
    expect(passesFilters(server(), filter({ minStars: 500 }))).toBe(false);
    expect(passesFilters(server(), filter({ maxStars: 500 }))).toBe(true);
    expect(passesFilters(server(), filter({ maxStars: 50 }))).toBe(false);
  });

  it("filters on last push", () => {
    const cutoff = Date.parse("2026-01-01T00:00:00Z");
    expect(passesFilters(server(), filter({ pushedAfter: cutoff }))).toBe(true);
    const stale = server({ gh: facts({ pushedAt: "2020-01-01T00:00:00Z" }) });
    expect(passesFilters(stale, filter({ pushedAfter: cutoff }))).toBe(false);
  });

  it("drops a repo with no github data from a push-date filter", () => {
    const gone = server({ gh: null });
    expect(passesFilters(gone, filter({ pushedAfter: 0 }))).toBe(false);
  });

  it("treats a 404'd repo as zero stars rather than crashing", () => {
    const gone = server({ gh: null });
    expect(passesFilters(gone, filter({ minStars: 1 }))).toBe(false);
    expect(passesFilters(gone, filter({ maxStars: 10 }))).toBe(true);
  });

  it("keeps a 404'd repo when no github filter is set", () => {
    expect(passesFilters(server({ gh: null }), DEFAULT_FILTER)).toBe(true);
  });
});
