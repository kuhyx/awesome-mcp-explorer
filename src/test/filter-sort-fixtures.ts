import type { FilterState, SortState } from "../lib/filter-sort.ts";
import type { GithubFacts, Server } from "../lib/server.ts";

import { DEFAULT_FILTER, DEFAULT_SORT } from "../lib/filter-sort.ts";

export function facts(over: Partial<GithubFacts> = {}): GithubFacts {
  return {
    archived: false,
    createdAt: "2024-01-01T00:00:00Z",
    forks: 0,
    isFoss: "yes",
    pushedAt: "2026-07-01T00:00:00Z",
    spdx: "MIT",
    stars: 100,
    ...over,
  };
}

export function server(over: Partial<Server> = {}): Server {
  return {
    badgeUrl: null,
    categories: ["Databases"],
    cost: { source: "inferred", value: "unknown" },
    description: "A server.",
    gh: facts(),
    glama: { license: "A", maintenance: "A", quality: "A" },
    id: "acme/widget",
    languages: ["typescript"],
    official: false,
    os: ["linux"],
    owner: "acme",
    rateLimited: { source: "inferred", value: "unknown" },
    repo: "widget",
    scope: ["cloud"],
    url: "https://github.com/acme/widget",
    ...over,
  };
}

export const filter = (over: Partial<FilterState> = {}): FilterState => {
	return {
	  ...DEFAULT_FILTER,
	  ...over,
	};
};
export const sort = (over: Partial<SortState> = {}): SortState => {
	return {
	  ...DEFAULT_SORT,
	  ...over,
	};
};
