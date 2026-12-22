import { afterEach, describe, expect, it, vi } from "vitest";

import { makeServer } from "../test/fixtures.ts";
import { fragmentOf } from "../test/html.ts";
import { PAGE_SIZE, PagedListView } from "./paged-list-view.ts";

const SERVERS = Array.from({ length: PAGE_SIZE * 2 + 1 }, (_, index) => makeServer({ id: `acme/s${index}` }));
const IDS = SERVERS.map((server) => server.id);

const observer: { reachEnd: (isIntersecting: boolean) => void } = { reachEnd: () => {} };

function build(): { root: HTMLElement; view: PagedListView } {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      public constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        observer.reachEnd = (isIntersecting): void => {
          callback([{ isIntersecting }]);
        };
      }
      public observe(): void {}
      public unobserve(): void {}
    },
  );
  const root = document.createElement("div");
  root.append(fragmentOf(`<div data-list><p data-empty hidden></p>
    <article class="row" data-id="acme/s0"><time class="row-age" datetime="2026-07-01T00:00:00Z">2026-07-01</time></article>
  </div>`));
  const view = new PagedListView(root);
  view.setServers(SERVERS);
  return { root, view };
}

function shown(root: HTMLElement): string[] {
  return [...root.querySelectorAll<HTMLElement>("[data-id]")].map((row) => row.dataset.id ?? "");
}

describe("PagedListView", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("shows one page and grows as the end comes into view", () => {
    const { root, view } = build();
    view.show(IDS);

    expect(shown(root)).toStrictEqual(IDS.slice(0, PAGE_SIZE));

    observer.reachEnd(false);

    expect(shown(root)).toHaveLength(PAGE_SIZE);

    observer.reachEnd(true);
    observer.reachEnd(true);
    observer.reachEnd(true);

    expect(shown(root)).toStrictEqual(IDS);
  });

  it("reorders, filters and reports an empty result", () => {
    const { root, view } = build();
    const empty = root.querySelector<HTMLElement>("[data-empty]")!;
    view.show([IDS[2]!, IDS[0]!, "unknown/id"]);

    expect(shown(root)).toStrictEqual([IDS[2], IDS[0]]);

    view.show([IDS[2]!, IDS[0]!, "unknown/id"]);
    view.show([]);

    expect(shown(root)).toStrictEqual([]);
    expect(empty.hidden).toBe(false);
  });

  it("dates rows relative to now, built ones included", () => {
    const { root, view } = build();
    view.refreshAges(Date.parse("2026-07-04T00:00:00Z"));
    view.show(IDS);

    expect([...root.querySelectorAll("time")].slice(0, 2).map((time) => time.textContent)).toStrictEqual(["3d", "3d"]);
  });
});
