import { describe, expect, it } from "vitest";

import { facts, filter, server, sort } from "../test/filter-sort-fixtures.ts";
import { applyFilterSort, DEFAULT_FILTER, DEFAULT_SORT } from "./filter-sort.ts";

describe("applyFilterSort", () => {
  const a = server({ gh: facts({ stars: 10 }), id: "a/one" });
  const b = server({ gh: facts({ stars: 300 }), id: "b/two" });
  const c = server({ gh: facts({ stars: 50 }), id: "c/three" });

  it("sorts by stars descending by default", () => {
    expect(applyFilterSort([a, b, c], DEFAULT_FILTER, DEFAULT_SORT).map((s) => s.id)).toEqual(
      ["b/two", "c/three", "a/one"],
    );
  });

  it("sorts by stars ascending", () => {
    expect(
      applyFilterSort([a, b, c], DEFAULT_FILTER, sort({ dir: "asc" })).map((s) => s.id),
    ).toEqual(["a/one", "c/three", "b/two"]);
  });

  it("sorts by name", () => {
    expect(
      applyFilterSort([b, a, c], DEFAULT_FILTER, sort({ dir: "asc", key: "name" })).map(
        (s) => s.id,
      ),
    ).toEqual(["a/one", "b/two", "c/three"]);
  });

  it("sorts by category", () => {
    const x = server({ categories: ["Zebra"], id: "x/x" });
    const y = server({ categories: ["Alpha"], id: "y/y" });
    expect(
      applyFilterSort([x, y], DEFAULT_FILTER, sort({ dir: "asc", key: "category" })).map(
        (s) => s.id,
      ),
    ).toEqual(["y/y", "x/x"]);
  });

  it("sorts by created and pushed dates", () => {
    const older = server({ gh: facts({ createdAt: "2020-01-01T00:00:00Z" }), id: "o/o" });
    const newer = server({ gh: facts({ createdAt: "2026-01-01T00:00:00Z" }), id: "n/n" });
    expect(
      applyFilterSort([older, newer], DEFAULT_FILTER, sort({ key: "created" })).map(
        (s) => s.id,
      ),
    ).toEqual(["n/n", "o/o"]);

    const stale = server({ gh: facts({ pushedAt: "2020-01-01T00:00:00Z" }), id: "s/s" });
    const fresh = server({ gh: facts({ pushedAt: "2026-07-01T00:00:00Z" }), id: "f/f" });
    expect(
      applyFilterSort([stale, fresh], DEFAULT_FILTER, sort({ key: "pushed" })).map(
        (s) => s.id,
      ),
    ).toEqual(["f/f", "s/s"]);
  });

  it("sorts by composite grade, best first", () => {
    const good = server({ glama: { license: "A", maintenance: "A", quality: "A" }, id: "g/g" });
    const bad = server({ glama: { license: "C", maintenance: "C", quality: "C" }, id: "b/b" });
    expect(
      applyFilterSort([bad, good], DEFAULT_FILTER, sort({ dir: "asc", key: "grade" })).map(
        (s) => s.id,
      ),
    ).toEqual(["g/g", "b/b"]);
  });

  it("sinks unknown values last in BOTH directions", () => {
    // An ungraded server is unknown, not worst: flipping the direction must not
    // promote it to the top of the list.
    const graded = server({ glama: { license: "C", maintenance: "C", quality: "C" }, id: "g/g" });
    const ungraded = server({ glama: null, id: "u/u" });
    const ids = (direction: "asc" | "desc") => {
      return applyFilterSort([ungraded, graded], DEFAULT_FILTER, sort({ dir: direction, key: "grade" })).map(
        (s) => s.id,
      );
    };
    expect(ids("asc")).toEqual(["g/g", "u/u"]);
    expect(ids("desc")).toEqual(["g/g", "u/u"]);
  });

  it("breaks ties on id, and orders two unknowns by id", () => {
    const one = server({ glama: null, id: "b/b" });
    const two = server({ glama: null, id: "a/a" });
    expect(
      applyFilterSort([one, two], DEFAULT_FILTER, sort({ key: "grade" })).map((s) => s.id),
    ).toEqual(["a/a", "b/b"]);
  });

  it("sinks a repo with no github data on every ordinal sort", () => {
    // A deleted repo (gh: null) is unknown on stars, pushed and created alike;
    // none of those may treat it as zero and rank it above a real repo.
    const gone = server({ gh: null, id: "z/gone" });
    const alive = server({ gh: facts({ stars: 1 }), id: "a/alive" });
    for (const key of ["stars", "pushed", "created"] as const) {
      // Both input orders: the comparator sees (null, value) one way and
      // (value, null) the other, and must sink the null either way.
      const ids = (input: (typeof gone)[]) =>
        applyFilterSort(input, DEFAULT_FILTER, sort({ dir: "asc", key })).map((s) => s.id);
      expect(ids([gone, alive])).toEqual(["a/alive", "z/gone"]);
      expect(ids([alive, gone])).toEqual(["a/alive", "z/gone"]);
    }
  });

  it("orders two data-less repos by id rather than arbitrarily", () => {
    const one = server({ gh: null, id: "b/b" });
    const two = server({ gh: null, id: "a/a" });
    expect(
      applyFilterSort([one, two], DEFAULT_FILTER, sort({ key: "stars" })).map(
        (s) => s.id,
      ),
    ).toEqual(["a/a", "b/b"]);
  });

  it("sorts text keys descending too", () => {
    const x = server({ id: "a/aaa" });
    const y = server({ id: "b/bbb" });
    expect(
      applyFilterSort([x, y], DEFAULT_FILTER, sort({ dir: "desc", key: "name" })).map(
        (s) => s.id,
      ),
    ).toEqual(["b/bbb", "a/aaa"]);
  });

  it("breaks a category tie on id", () => {
    const x = server({ categories: ["Same"], id: "b/b" });
    const y = server({ categories: ["Same"], id: "a/a" });
    expect(
      applyFilterSort([x, y], DEFAULT_FILTER, sort({ dir: "asc", key: "category" })).map(
        (s) => s.id,
      ),
    ).toEqual(["a/a", "b/b"]);
  });

  it("sorts a repo with no categories at all", () => {
    // Three entries have an empty description upstream; an empty category list
    // is the same class of hole and must not throw.
    const none = server({ categories: [], id: "n/none" });
    const some = server({ categories: ["Alpha"], id: "s/some" });
    expect(
      applyFilterSort([some, none], DEFAULT_FILTER, sort({ dir: "asc", key: "category" })).map(
        (s) => s.id,
      ),
    ).toEqual(["n/none", "s/some"]);
  });

  it("ties on equal stars fall back to id order", () => {
    const one = server({ gh: facts({ stars: 5 }), id: "b/b" });
    const two = server({ gh: facts({ stars: 5 }), id: "a/a" });
    expect(
      applyFilterSort([one, two], DEFAULT_FILTER, sort({ dir: "asc" })).map((s) => s.id),
    ).toEqual(["a/a", "b/b"]);
  });

  it("filters and sorts together", () => {
    const rust = server({ gh: facts({ stars: 5 }), id: "r/r", languages: ["rust"] });
    const result = applyFilterSort(
      [a, b, rust],
      filter({ languages: { excludes: [], includes: ["typescript"] } }),
      DEFAULT_SORT,
    );
    expect(result.map((s) => s.id)).toEqual(["b/two", "a/one"]);
  });

  it("does not mutate the input array", () => {
    const input = [a, b, c];
    applyFilterSort(input, DEFAULT_FILTER, DEFAULT_SORT);
    expect(input.map((s) => s.id)).toEqual(["a/one", "b/two", "c/three"]);
  });

  it("returns nothing for an empty list", () => {
    expect(applyFilterSort([], DEFAULT_FILTER, DEFAULT_SORT)).toEqual([]);
  });
});
