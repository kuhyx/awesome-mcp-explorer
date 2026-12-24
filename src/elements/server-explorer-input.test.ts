import { fireEvent, screen, waitFor, within } from "@testing-library/dom";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { aaa, DEFAULT_ORDER, search, slider, tri, visibleIds } from "../test/explorer-page.ts";
import { SERVERS } from "../test/fixtures.ts";
import { insertHome, mountHome, stubServers } from "../test/mount.ts";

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

describe("range sliders", () => {
  it("stars: stepping a thumb sets a bound, returning to the edge clears it", async () => {
    const user = userEvent.setup();
    await mountHome();
    const low = screen.getByRole("slider", { name: "Stars minimum" });
    await user.click(low);
    low.focus();
    await user.keyboard("{ArrowRight}");
    expect(search()).toBe("?minStars=500");
    expect(visibleIds()).toEqual(["acme/ddd-server", "acme/ccc-server", "acme/aaa-server"]);
    await user.keyboard("{ArrowLeft}");
    expect(search()).toBe("");
    expect(slider("Stars").hasAttribute("lo")).toBe(false);

    const high = screen.getByRole("slider", { name: "Stars maximum" });
    high.focus();
    await user.keyboard("{ArrowLeft}");
    expect(search()).toBe("?maxStars=1500");
    expect(slider("Stars").getAttribute("hi")).toBe("1500");
    await user.keyboard("{ArrowRight}");
    expect(search()).toBe("");
  });

  it("last push: the low thumb filters, the high thumb snaps back", async () => {
    const user = userEvent.setup();
    await mountHome();
    const low = screen.getByRole("slider", { name: "Last push minimum" });
    low.focus();
    await user.keyboard("{End}");
    expect(search()).toMatch(/^\?since=\d+$/);
    expect(visibleIds().length).toBeLessThan(5);
    await user.keyboard("{Home}");
    expect(search()).toBe("");

    const high = screen.getByRole("slider", { name: "Last push maximum" });
    high.focus();
    await user.keyboard("{ArrowLeft}");
    expect(search()).toBe("");
    expect(slider("Last push").hasAttribute("hi")).toBe(false);
  });

  it("ignores a bubbling change that is not from a slider", async () => {
    await mountHome();
    const box = screen.getByRole("searchbox");
    box.dispatchEvent(
      new CustomEvent("change", { bubbles: true, detail: { hi: 1, lo: 1 } }),
    );
    expect(search()).toBe("");
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
  });

  it("does not read a checkbox-style native change as a range", async () => {
    await mountHome();
    fireEvent.change(document.querySelector<HTMLSelectElement>('[data-axis="license"]') as HTMLElement);
    expect(search()).toBe("");
  });
});

describe("presets", () => {
  it("applies a built-in preset, filter and sort together", async () => {
    const user = userEvent.setup();
    await mountHome();
    await user.click(screen.getByRole("button", { name: "Actively maintained" }));
    expect(search()).toBe("?live=1&sort=pushed");
    expect(visibleIds()).not.toContain("acme/ddd-server");
    expect(document.querySelector('[data-sort-key="pushed"]')).toHaveAttribute("aria-pressed", "true");
  });

  it("saves the current view, persists it, applies it and deletes it", async () => {
    const user = userEvent.setup();
    await mountHome();
    const save = screen.getByRole("button", { name: "Save current as preset" });
    expect(save).toBeDisabled();

    await user.click(tri("Rust: off"));
    await user.type(screen.getByLabelText("Preset name"), "  My rust  ");
    expect(save).toBeEnabled();
    await user.click(save);
    expect(screen.getByLabelText("Preset name")).toHaveValue("");
    expect(save).toBeDisabled();
    const saved = screen.getByRole("button", { name: "My rust" });
    expect(saved.closest(".preset-saved")).not.toBeNull();
    expect(globalThis.localStorage.getItem("awesome-mcp-explorer:presets")).toContain("My rust");

    await user.click(screen.getByRole("button", { name: "Reset filters" }));
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
    await user.click(saved);
    expect(visibleIds()).toEqual(["acme/bbb-server"]);

    await user.click(screen.getByRole("button", { name: "Delete preset My rust" }));
    expect(screen.queryByRole("button", { name: "My rust" })).not.toBeInTheDocument();
    expect(globalThis.localStorage.getItem("awesome-mcp-explorer:presets")).toBe("[]");
  });

  it("restores saved presets on the next visit", async () => {
    globalThis.localStorage.setItem(
      "awesome-mcp-explorer:presets",
      JSON.stringify([{ name: "Kept", search: "aaa=1" }]),
    );
    await mountHome();
    expect(screen.getByRole("button", { name: "Kept" })).toBeInTheDocument();
  });

  it("ignores submitting a blank name", async () => {
    await mountHome();
    const form = document.querySelector<HTMLFormElement>("[data-preset-form]");
    if (form === null) throw new Error("no form");
    fireEvent.submit(form);
    expect(globalThis.localStorage.getItem("awesome-mcp-explorer:presets")).toBeNull();
  });
});

describe("keyboard", () => {
  it("/ focuses search, a toggles Triple-A, ? and Esc drive the help", async () => {
    const user = userEvent.setup();
    await mountHome();
    const help = document.querySelector<HTMLElement>("[data-help]");
    expect(help).not.toBeVisible();

    await user.keyboard("/");
    expect(screen.getByRole("searchbox")).toHaveFocus();
    await user.keyboard("a");
    expect(screen.getByRole("searchbox")).toHaveValue("a");
    expect(search()).toBe("?q=a");

    await user.keyboard("{Escape}");
    expect(screen.getByRole("searchbox")).not.toHaveFocus();
    await user.clear(screen.getByRole("searchbox"));
    (document.activeElement as HTMLElement).blur();

    await user.keyboard("a");
    expect(search()).toBe("?aaa=1");
    await user.keyboard("a");
    expect(search()).toBe("");

    await user.keyboard("?");
    expect(help).toBeVisible();
    expect(within(help!).getByLabelText("focus search")).toBeVisible();
    await user.keyboard("?");
    expect(help).not.toBeVisible();
    await user.keyboard("?");
    await user.keyboard("{Escape}");
    expect(help).not.toBeVisible();
  });

  it("stops listening when the element leaves the page", async () => {
    const user = userEvent.setup();
    const explorer = await mountHome();
    explorer.remove();
    await user.keyboard("a");
    expect(search()).toBe("");
  });
});

describe("history", () => {
  it("follows Back/Forward by re-reading the URL", async () => {
    await mountHome();
    globalThis.history.replaceState(null, "", "/?lang=rust");
    globalThis.dispatchEvent(new PopStateEvent("popstate"));
    expect(visibleIds()).toEqual(["acme/bbb-server"]);
    expect(tri("Rust: include")).toBeInTheDocument();
    globalThis.history.replaceState(null, "", "/");
    globalThis.dispatchEvent(new PopStateEvent("popstate"));
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
  });

  it("stops following history once removed", async () => {
    const explorer = await mountHome();
    explorer.remove();
    globalThis.history.replaceState(null, "", "/?lang=rust");
    globalThis.dispatchEvent(new PopStateEvent("popstate"));
    expect(explorer.querySelectorAll(".row:not([hidden])")).toHaveLength(5);
  });
});

describe("clicks that are not controls", () => {
  it("ignores text, slider thumbs and unlabelled buttons", async () => {
    const user = userEvent.setup();
    await mountHome();
    await user.click(document.querySelector(".count")!);
    await user.click(screen.getByRole("slider", { name: "Stars minimum" }));
    expect(search()).toBe("");
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
  });
});

describe("before the data arrives", () => {
  function deferFetch(): (value: unknown) => void {
    let resolve: (value: unknown) => void = () => {};
    vi.stubGlobal(
      "fetch",
      () => {
        return new Promise<Response>((done) => {
          resolve = (value: unknown): void => {
            done(Response.json(value));
          };
        });
      },
    );
    return (value: unknown): void => {
      resolve(value);
    };
  }

  it("keeps the printed list, records interaction in the URL, then applies it", async () => {
    const user = userEvent.setup();
    const finish = deferFetch();
    insertHome();
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
    await user.click(aaa());
    expect(search()).toBe("?aaa=1");
    globalThis.dispatchEvent(new PopStateEvent("popstate"));
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
    finish(SERVERS);
    await waitFor(() => {
      expect(visibleIds()).toEqual(["acme/aaa-server"]);
    });
  });

  it("does nothing if the element left the page before the data arrived", async () => {
    const finish = deferFetch();
    const explorer = insertHome();
    const sliderElement = slider("Stars");
    explorer.remove();
    finish(SERVERS);
    await new Promise((done) => setTimeout(done, 10));
    expect(sliderElement.values).toEqual([]);
  });
});

describe("when servers.json cannot be loaded", () => {
  it("shows the error icon, logs the detail, and leaves the printed rows alone", async () => {
    vi.stubGlobal("fetch", () => Promise.resolve(new Response("", { status: 500 })));
    insertHome();
    const logged = vi.spyOn(console, "error").mockReturnValue();
    const message = document.querySelector<HTMLElement>("[data-error]");
    await waitFor(() => {
      expect(message).toBeVisible();
    });
    expect(message).toHaveTextContent("servers.json: HTTP 500");
    expect(message?.querySelector("[data-error-detail]")).toHaveClass("sr-only");
    expect(message?.querySelector("svg[data-icon='error']")).toBeInTheDocument();
    expect(logged).toHaveBeenCalledWith("servers.json: HTTP 500");
    expect(visibleIds()).toEqual(DEFAULT_ORDER);
  });

  it("reports a file that is not a server list", async () => {
    stubServers({ nope: true });
    insertHome();
    await waitFor(() => {
      expect(document.querySelector("[data-error-detail]")).toHaveTextContent(
        "servers.json is not a list of servers",
      );
    });
  });
});
