import { afterEach, describe, expect, it } from "vitest";

import { fragmentOf } from "../test/html.ts";
import { visibleWords } from "../test/visible-words.ts";

describe("visibleWords title handling", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("one-word icon tooltip is excluded", () => {
    document.body.append(fragmentOf(`<button title="Export"></button>`));
    const report = visibleWords(document.body);
    expect(report.words).not.toContain("title/placeholder on <button>");
  });

  it("multi-word title is reported as chrome", () => {
    document.body.append(fragmentOf(`<button title="Export data"></button>`));
    const report = visibleWords(document.body);
    expect(report.words).toContain("title/placeholder on <button>");
  });

  it("single-word title with a period is reported", () => {
    document.body.append(fragmentOf(`<button title="Export."></button>`));
    const report = visibleWords(document.body);
    expect(report.words).toContain("title/placeholder on <button>");
  });
});
