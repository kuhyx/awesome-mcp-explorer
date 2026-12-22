import { afterEach, describe, expect, it, vi } from "vitest";

import { absoluteUrl, BASE_URL, relativeHref } from "./site-config.ts";

describe("absoluteUrl", () => {
  it("resolves against the root of the site's own host", () => {
    expect(absoluteUrl("about/")).toBe("https://awesome-mcp-explorer.kuhy.duckdns.org/about/");
    expect(absoluteUrl("")).toBe(BASE_URL);
  });

  it("rejects a leading slash, so site paths stay relative to BASE_URL", () => {
    expect(() => absoluteUrl("/llms.txt")).toThrow(/leading slash/u);
  });
});

describe("relativeHref", () => {
  it.each([
    ["", "about/", "about/"],
    ["", "llms.txt", "llms.txt"],
    ["about/", "", "../"],
    ["about/", "filters/", "../filters/"],
    ["about/", "about/index.md", "index.md"],
    ["about/", "about/", "./"],
    ["", "", "./"],
  ])("from %j to %j is %j", (from, to, expected) => {
    expect(relativeHref(from, to)).toBe(expected);
  });

  it("passes external URLs through", () => {
    expect(relativeHref("about/", "https://glama.ai/mcp")).toBe("https://glama.ai/mcp");
  });
});

describe("the site build", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("serves from the path the build script passes", async () => {
    vi.stubEnv("SITE_APP", "1");
    vi.stubEnv("SITE_BASE", "/apps/awesome-mcp-explorer/");
    vi.resetModules();
    const config = await import("./site-config.ts");

    expect(config.SITE_APP_BASE).toBe("/apps/awesome-mcp-explorer/");
    expect(config.BASE_URL).toBe("https://kuhy.duckdns.org/apps/awesome-mcp-explorer/");
  });
});
