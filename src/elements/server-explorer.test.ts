import { screen } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { aaa, DEFAULT_ORDER, search, slider, status, tri, visibleIds } from "../test/explorer-page.ts";
import { SERVERS } from "../test/fixtures.ts";
import { mountHome, stubServers } from "../test/mount.ts";

beforeEach(() => {
  globalThis.history.replaceState(null, "", "/");
  globalThis.localStorage.clear();
  stubServers(SERVERS);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("hydration", () => {
  it("keeps the prerendered rows in default order and shows the full count", async () => {
    await mountHome();
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
    expect(status()).toBe("5 / 5");
  });

  it("replaces printed dates with ages relative to page load", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-04T00:00:00Z"));
    await mountHome();
    vi.useRealTimers();
    const ages = [...document.querySelectorAll("time.row-age")].map((t) => t.textContent);
    expect(ages).toContain("3d");
    expect(ages.every((age) => /^\d+(d|mo|y)$/.test(age))).toBe(true);
  });

  it("restores every filter and the sort from the URL, and shows them in the controls", async () => {
    globalThis.history.replaceState(
      null,
      "",
      "/?aaa=1&q=aaa&lang=typescript,!rust&sort=name&dir=asc&min=quality:A",
    );
    await mountHome();
    expect(visibleIds()).toEqual(["acme/aaa-server"]);
    expect(status()).toBe("1 / 5");
    expect(document.querySelector<HTMLInputElement>("[data-search]")?.value).toBe("aaa");
    expect(aaa()).toHaveAttribute("aria-pressed", "true");
    expect(tri("TS/JS: include")).toHaveAttribute("aria-pressed", "true");
    expect(tri("Rust: exclude")).toBeInTheDocument();
    expect(document.querySelector('[data-sort-key="name"]')).toHaveAttribute("aria-pressed", "true");
    expect(tri("Sort ascending")).toHaveTextContent("↑");
    expect(document.querySelector<HTMLSelectElement>('[data-axis="quality"]')?.value).toBe("A");
    const summary = document.querySelector('[data-facet="languages"] .facet-summary');
    expect(summary).toHaveAttribute("aria-label", "TS/JS · not Rust");
    expect(summary).toHaveTextContent("✓1 ✕1");
  });

  it("restores a stars bound onto the slider", async () => {
    globalThis.history.replaceState(null, "", "/?minStars=500&maxStars=1500");
    await mountHome();
    expect(visibleIds()).toEqual(["acme/ccc-server", "acme/aaa-server"]);
    expect(slider("Stars").getAttribute("lo")).toBe("500");
    expect(slider("Stars").getAttribute("hi")).toBe("1500");
  });

  it("gives the sliders their distributions and readouts", async () => {
    await mountHome();
    expect(slider("Stars").values).toEqual([50, 500, 1500, 12_000]);
    expect(slider("Stars").querySelector(".slider-value")).toHaveTextContent("50 – 12k");
    expect(slider("Last push").values).toHaveLength(4);
    expect(slider("Last push").querySelector(".slider-value")).toHaveTextContent("2025-01 – 2026-07");
  });
});

describe("a URL naming a value the page has no button for", () => {
  it("still filters and summarises it", async () => {
    globalThis.history.replaceState(null, "", "/?cat=Nonexistent");
    await mountHome();
    expect(visibleIds()).toEqual([]);
    expect(document.querySelector('[data-facet="categories"] .facet-summary')).toHaveAttribute(
      "aria-label",
      "Nonexistent",
    );
  });
});

describe("search", () => {
  it("filters as you type, writes the URL, and restores on clear", async () => {
    const user = userEvent.setup();
    await mountHome();
    const box = screen.getByRole("searchbox", { name: "Search servers" });
    await user.type(box, "bbb");
    expect(visibleIds()).toEqual(["acme/bbb-server"]);
    expect(search()).toBe("?q=bbb");
    await user.clear(box);
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
    expect(search()).toBe("");
  });

  it("keeps the closest server when no name matches", async () => {
    const user = userEvent.setup();
    await mountHome();
    await user.type(screen.getByRole("searchbox"), "zzzzqqq");
    expect(visibleIds()).toHaveLength(1);
  });

  it("shows the empty message when the filters leave nothing", async () => {
    const user = userEvent.setup();
    globalThis.history.replaceState(null, "", "/?q=aaa&lang=!typescript,!rust&min=quality:A");
    await mountHome();
    expect(visibleIds()).toEqual([]);
    const empty = screen.getByLabelText("No servers match these filters");
    expect(empty).toBeVisible();
    expect(empty).toHaveTextContent("");
    await user.click(tri("TS/JS: exclude"));
    expect(empty).not.toBeVisible();
  });
});

describe("tri-state facets", () => {
  it("cycles off -> include -> exclude -> off and keeps counts in step", async () => {
    const user = userEvent.setup();
    await mountHome();
    await user.click(tri("Rust: off"));
    expect(visibleIds()).toEqual(["acme/bbb-server"]);
    expect(search()).toBe("?lang=rust");
    expect(document.querySelector('[data-facet="languages"] .facet-summary')).toHaveAttribute("aria-label", "Rust");

    await user.click(tri("Rust: include"));
    expect(visibleIds()).toEqual(DEFAULT_ORDER.filter((id) => id !== "acme/bbb-server"));
    expect(search()).toBe("?lang=!rust");

    await user.click(tri("Rust: exclude"));
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
    expect(search()).toBe("");
  });

  it("counts reflect the current results, and an empty option is disabled", async () => {
    const user = userEvent.setup();
    await mountHome();
    expect(tri("Rust: off").querySelector(".tri-count")).toHaveTextContent("1");
    await user.click(aaa());
    expect(tri("Rust: off").querySelector(".tri-count")).toHaveTextContent("0");
    expect(tri("Rust: off")).toBeDisabled();
    expect(tri("TS/JS: off").querySelector(".tri-count")).toHaveTextContent("1");
    expect(aaa()).toHaveAttribute("aria-pressed", "true");
  });

  it("filters by category through the data-driven picker", async () => {
    const user = userEvent.setup();
    await mountHome();
    await user.click(tri("Search & Data Extraction: off"));
    expect(visibleIds()).toEqual(["acme/ddd-server", "acme/ccc-server"]);
  });
});

describe("provenance and grade controls", () => {
  it("toggles official and hide-archived", async () => {
    const user = userEvent.setup();
    await mountHome();
    await user.click(screen.getByRole("button", { name: /Official only/ }));
    expect(visibleIds()).toEqual(["acme/ddd-server"]);
    expect(search()).toBe("?official=1");
    await user.click(screen.getByRole("button", { name: /Official only/ }));
    await user.click(screen.getByRole("button", { name: "Hide archived" }));
    expect(visibleIds()).not.toContain("acme/ddd-server");
    expect(search()).toBe("?live=1");
  });

  it("sets and clears a minimum grade per axis", async () => {
    const user = userEvent.setup();
    await mountHome();
    const maintenance = document.querySelector<HTMLSelectElement>('[data-axis="maintenance"]');
    const quality = document.querySelector<HTMLSelectElement>('[data-axis="quality"]');
    if (maintenance === null || quality === null) throw new Error("no selects");
    await user.selectOptions(maintenance, "A");
    expect(visibleIds()).toEqual(["acme/aaa-server"]);
    await user.selectOptions(quality, "A");
    expect(search()).toBe("?min=quality:A,maintenance:A");
    await user.selectOptions(maintenance, "");
    expect(search()).toBe("?min=quality:A");
    expect(maintenance.value).toBe("");
  });

  it("toggles a coverage chip and warns about ungraded servers it cannot speak for", async () => {
    const user = userEvent.setup();
    await mountHome();
    const warning = document.querySelector<HTMLElement>("[data-ungraded]");
    expect(warning).not.toBeVisible();
    await user.click(screen.getByRole("button", { name: /Not on Glama/ }));
    expect(visibleIds()).toEqual(["acme/ccc-server", "acme/eee-server"]);
    expect(warning).toBeVisible();
    expect(warning).toHaveTextContent("2");
    expect(warning).toHaveAttribute("aria-label", "2 matching without a Glama grade");
    await user.type(screen.getByRole("searchbox"), "eee-");
    expect(warning).toHaveTextContent("1");
    await user.click(screen.getByRole("button", { name: /Not on Glama/ }));
    expect(warning).not.toBeVisible();
  });
});

describe("sorting", () => {
  it("changes the sort key and reorders the rows", async () => {
    const user = userEvent.setup();
    await mountHome();
    await user.click(document.querySelector('[data-sort-key="name"]')!);
    expect(visibleIds()).toEqual([
      "acme/eee-server",
      "acme/ddd-server",
      "acme/ccc-server",
      "acme/bbb-server",
      "acme/aaa-server",
    ]);
    expect(search()).toBe("?sort=name");
    expect(document.querySelector('[data-sort-key="name"]')).toHaveAttribute("aria-pressed", "true");
    expect(document.querySelector('[data-sort-key="stars"]')).toHaveAttribute("aria-pressed", "false");
  });

  it("flips the direction", async () => {
    const user = userEvent.setup();
    await mountHome();
    await user.click(tri("Sort descending"));
    expect(visibleIds()).toEqual([
      "acme/bbb-server",
      "acme/aaa-server",
      "acme/ccc-server",
      "acme/ddd-server",
      "acme/eee-server",
    ]);
    expect(tri("Sort ascending")).toHaveTextContent("↑");
    await user.click(tri("Sort ascending"));
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
  });
});

describe("reset, copy link and export", () => {
  it("offers Reset only while a filter is active and clears everything", async () => {
    const user = userEvent.setup();
    await mountHome();
    const reset = document.querySelector<HTMLElement>('[data-action="reset"]');
    expect(reset).not.toBeVisible();
    await user.click(tri("Rust: off"));
    expect(reset).toBeVisible();
    expect(reset).toHaveTextContent("1");
    await user.click(tri("Rust: include"));
    await user.click(screen.getByRole("button", { name: "Official only" }));
    expect(reset).toHaveTextContent("2");
    await user.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
    expect(search()).toBe("");
    expect(reset).not.toBeVisible();
  });

  it("opens and closes the filters from the button of the site build", async () => {
    await mountHome();
    // Only the /apps/ build prints it (stat-bar.astro); the fixture is the normal page.
    const button = document.createElement("button");
    button.dataset.action = "toggle-filters";
    document.querySelector(".statbar-actions")!.append(button);
    const app = document.querySelector(".app")!;
    button.click();
    expect(app).toHaveAttribute("data-filters-open");
    expect(button).toHaveAttribute("aria-expanded", "true");
    button.click();
    expect(app).not.toHaveAttribute("data-filters-open");
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("copies the current address", async () => {
    const user = userEvent.setup();
    const write = vi.spyOn(navigator.clipboard, "writeText");
    await mountHome();
    await user.click(tri("Rust: off"));
    const copy = screen.getByRole("button", { name: "Copy link" });
    await user.click(copy);
    expect(write).toHaveBeenCalledWith(expect.stringContaining("?lang=rust"));
    expect(copy).toHaveAttribute("data-copied");
  });

  it("exports the current results as a download", async () => {
    const user = userEvent.setup();
    const blobs: Blob[] = [];
    vi.stubGlobal("URL", {
      createObjectURL: (blob: Blob): string => {
        blobs.push(blob);
        return "blob:fake";
      },
      revokeObjectURL: vi.fn(),
    });
    const downloads: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function click(
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
    await mountHome();
    await user.click(tri("Rust: off"));
    const menu = screen.getByLabelText("Export");
    await user.selectOptions(menu, "csv");
    expect(downloads).toEqual(["mcp-servers.csv"]);
    expect(blobs[0]?.type).toBe("text/csv");
    expect(await blobs[0]?.text()).toContain("acme/bbb-server");
    expect(await blobs[0]?.text()).not.toContain("acme/aaa-server");
    expect(menu).toHaveValue("");
    await user.selectOptions(menu, "");
    expect(downloads).toHaveLength(1);
  });
});
