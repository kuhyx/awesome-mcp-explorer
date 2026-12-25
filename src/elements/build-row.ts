/**
 * Builds one server row in the browser, for the site build, which prerenders
 * only the first rows. It mirrors components/server-row.astro; build-row.test.ts
 * fails when the two drift apart.
 */
import type { IconName } from "../lib/icons.ts";
import type { Server } from "../lib/server.ts";

import { FACETS } from "../lib/facet-defs.ts";
import { COST_LABELS, COST_MARKS, formatDate, formatStars, RATE_LABELS, RATE_MARKS } from "../lib/format.ts";
import { GRADE_AXES } from "../lib/grade.ts";
import { AXIS_ICONS, AXIS_TIPS } from "../lib/icons.ts";

const SVG = "http://www.w3.org/2000/svg";

type Child = Node | string;

function element(
  document: Document,
  tag: string,
  attributes: Readonly<Record<string, string>>,
  ...children: Child[]
): HTMLElement {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

function icon(document: Document, name: IconName): SVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", "icon");
  svg.dataset.icon = name;
  const use = document.createElementNS(SVG, "use");
  use.setAttribute("href", `#i-${name}`);
  svg.append(use);
  return svg;
}

/**
 * A glyph or icon that stands for words: spoken name, tooltip, image role.
 */
function mark(
  document: Document,
  [classes, label, title]: readonly [string, string, string],
  ...children: Child[]
): HTMLElement {
  return element(document, "span", { "aria-label": label, class: classes, role: "img", title }, ...children);
}

function head(document: Document, server: Server): HTMLElement {
  const link = { class: "row-name", href: server.url, rel: "noreferrer", target: "_blank" };
  const node = element(document, "div", { class: "row-head" }, element(document, "a", link, server.id));
  if (server.official) node.append(mark(document, ["pill is-info", "Official implementation", "Official"], "🎖️"));
  if (server.gh?.archived === true) {
    node.append(mark(document, ["pill is-danger pill-dead", "Archived on GitHub", "Archived"], icon(document, "archive")));
  }
  return node;
}

function chips(document: Document, server: Server): HTMLElement {
  const pill = (c: string, t: string): HTMLElement => element(document, "span", { class: `pill ${c}` }, t);
  const facts = [
    ["cost", server.cost, "coin", COST_LABELS[server.cost.value], COST_MARKS[server.cost.value], "Cost"],
    ["rateLimited", server.rateLimited, "gauge", RATE_LABELS[server.rateLimited.value], RATE_MARKS[server.rateLimited.value], "Rate-limit"],
  ] as const;
  return element(
    document,
    "div",
    { class: "row-chips" },
    ...server.languages.map((language) => pill("pill-lang", language)),
    ...server.scope.map((scope) => pill("pill-scope", scope)),
    ...facts.map(([key, fact, name, label, glyph, fallback]) => {
      const isInferred = fact.source === "inferred";
      const tip = FACETS.find((facet) => facet.key === key)?.tip ?? fallback;
      return mark(
        document,
        [`pill ${isInferred ? "pill-inferred" : "pill-fact"}`, isInferred ? `${label}, inferred` : label, tip],
        ...(isInferred ? [element(document, "span", { "aria-hidden": "true", class: "dot is-hollow" })] : []),
        icon(document, name),
        glyph,
      );
    }),
    ...server.categories.map((category) => pill("pill-cat", category)),
  );
}

function gradeMark(document: Document, axis: (typeof GRADE_AXES)[number], grade: string | undefined): HTMLElement {
  const label = `${axis}: ${grade ?? "not graded"}`;
  return mark(
    document,
    [`grade grade-${grade ?? "ungraded"} pill has-tone`, label, AXIS_TIPS[axis]],
    icon(document, AXIS_ICONS[axis]),
    grade ?? "",
  );
}

function grades(document: Document, { glama }: Server): HTMLElement {
  const marks =
    glama === null
      ? [mark(document, ["grade grade-none pill has-tone", "not on Glama", "Ungraded"], "∅")]
      : GRADE_AXES.map((axis) => gradeMark(document, axis, glama[axis] ?? undefined));
  return element(document, "div", { class: "grades" }, ...marks);
}

function stats(document: Document, { gh }: Server): HTMLElement {
  const stars = `★ ${gh === null ? "?" : formatStars(gh.stars)}`;
  const spdx = gh?.spdx ?? null;
  const age = gh === null ? null : element(document, "time", { class: "row-age", datetime: gh.pushedAt }, formatDate(gh.pushedAt));
  return element(
    document,
    "div",
    { class: "row-stats" },
    element(document, "span", { "aria-label": "GitHub stars", role: "img", title: "Stars" }, stars),
    age === null
      ? mark(document, ["foss-no", "repository gone", "Gone"], icon(document, "link-off"))
      : element(document, "span", { class: "row-pushed", title: "Updated" }, icon(document, "clock"), " ", age),
    spdx === null
      ? mark(document, ["foss-no", "No licence file: all rights reserved", "Proprietary"], "©")
      : element(document, "span", { class: `row-spdx ${gh?.isFoss === "yes" ? "foss-yes" : "foss-no"}` }, spdx),
  );
}

export function buildRow(server: Server, document: Document): HTMLElement {
  const isArchived = server.gh?.archived === true;
  return element(
    document,
    "article",
    { class: isArchived ? "row row-archived card" : "row card", "data-id": server.id },
    element(
      document,
      "div",
      { class: "row-main" },
      head(document, server),
      element(document, "p", { class: "row-desc" }, server.description),
      chips(document, server),
    ),
    element(document, "div", { class: "row-meta" }, grades(document, server), stats(document, server)),
  );
}
