# The `awesome-mcp-explorer` site helps you find MCP servers

**We do not use this app now (`2026-12-31`).**
You can read this repo, but no one works on it.

This site lets you filter and sort each server in
[`punkpeye/awesome-mcp-servers`](https://github.com/punkpeye/awesome-mcp-servers).
That list holds 2,981 servers.
You can filter them by the grade from `Glama`, by licence, and by scope.
You can also filter them by language and by `OS`.
The stars show how well liked a server is.
You can filter the list by stars too.
The date of the last push shows how much work it still gets.
You can filter the list by that date as well.
You can run the site offline, since it needs just plain files.
The URL holds each filter that you set.

```bash
./run.sh
```

That script picks a `Node 24+` that your PC already has.
If you have none, it gets the `LTS` that came out last through `nvm`.
It does not touch `nvm` if you have a `Node`.
It then installs the packages.
It builds the data set if you do not have it yet.
It serves the site and starts your browser on it.

## This part says why we built the site

We draw the list from one `README` file of `1.1 MB`.
That `README` puts each key fact in flat `markdown` as an emoji.
Those facts tell you if a server is official.
They also name the language of its code.
They tell you if it runs on your PC or calls a cloud API.
A whole new site holds the grades of each server.
No one can ask the list for each triple-A, `FOSS`, `Rust` server.
That server must run on your PC and must not call a cloud API.
Folks must still keep it up too.

This site finds those servers with one URL:

```
?aaa=1&foss=yes&scope=local,!cloud&lang=rust&sort=pushed
```

## This list shows what each filter reads

- The `Glama` badge feeds the **triple-A** filter and the three grades.
- That badge grades the `licence`, `quality` and `maintenance` of each server.
- The official filter reads the `🎖️` mark in the `README`.
- The `README` marks 183 servers as official.
- The scope filter reads the `☁️🏠📟` marks in the `README`.
- The filter has three values, `local`, `cloud` and `embedded`.
- One filter holds all three values, not two filters.
- The `OS` filter reads the `🍎🪟🐧` marks in the `README`.
- The language filter reads an emoji in the `README`.
- The `README` has emoji for 8 languages.
- The licence filter (`FOSS`) reads the `GitHub` API.
- We trust its `license.spdx_id` field more than each other source.
- The star and last push filters read the `GitHub` API.
- Their bars know how the counts spread out.
- The `archived` filter reads the `GitHub` API, so you can hide dead repos.
- The group filter reads each `###` part of the `README`.
- The `README` has 54 such parts.
- The **cost and rate cap** filters read our own guess.
- The note below tells you why you should not trust that guess.

Each of 7 filters has **three states**.
You can set the licence, cost, rate cap, language, scope, `OS` and group so.
One click lets a value in.
Two clicks keep the value out.
A third click wipes the choice.
The URL `?cost=likely-free,unknown` keeps each free server and each one with no known cost.
The URL `?scope=local,!cloud` keeps each local server but drops each cloud one.

The site has more tools too.
A loose search shows you the near hits.
You can sort the list on six keys.
You can save a set of filters and load it back.
You can save the list as `JSON`, `CSV` or `Markdown`.
A few keys give you short cuts.
The `/` key puts you in the search box.
The `a` key turns the triple-A filter on or off.
The `?` key shows the help.

## These two notes need a close read

**We guess the cost and the rate cap, and no source gives that data.**
The source list does not post them, and `Glama` does not post them.
We guess them from the scope marks of each server.
We also read the text that sums up each server.
That makes a weak guess.
The guess marks 1,466 of 2,981 servers as not known (`unknown`).
The site draws a dash line round each guess.
So no one can take a guess for a fact.
You can fix each guess in [`data/overrides.json`](data/overrides.json).

**`Glama` gives no grade at all to about 12% of the servers.**
We treat a blank grade as not known, not as bad.
A blank grade never meets a grade filter.
The page tells you the count of servers that a grade filter cannot judge.
So you never take an empty list as proof that no such server lives.

## These steps build the data

`pnpm run build:data` joins three kinds of data into `public/servers.json`:

1. **The `README`** gives the shape, the emoji marks, and the groups.
2. **The `GitHub` API** gives the licence, stars, last push, and the `archived` flag.
   We trust its licence data.
   The licence field of `Glama` holds `null` for about 24% of servers.
3. **Each `Glama` score badge** gives three grades on the `A` to `F` scale.

We build the data file once and commit it.
The browser does not pull it live.
The browser cannot build the file.
`CORS` blocks calls to both of them.
`GitHub` lets a user with no sign in make just 60 calls an hour.
The list holds about 3,000 repos.
The `data/cache/` path keeps all the data that the build gets.
So you can run the build once more at next to no cost.

A few of these points need more care than they seem to.
The code notes each one where it makes the call.

- **The code must match each emoji on its base code point.**
  One entry has a bare `🎖` with no `variation selector`.
  Of 964 `Windows` entries, 963 have a bare `🪟`.
  Just one entry adds the `U+FE0F` mark.
  A match on the raw emoji drops real data.
- **A dash on a `Glama` badge means "no grade", not `A−`.**
  `Glama` has no `+` or `−` marks.
  Its scale runs `A/B/C/D/F`.
  The `scripts/lib/decode-badge.ts` file holds this code.
- **The build tries the badge link of each server.**
  If the `README` links no badge, the code makes one.
  It builds that link from the `owner/repo` name on `GitHub`.
  Just about 55% of the entries link a badge.
  Yet `Glama` grades about 88% of them.
- **The `robots.txt` file of `Glama` sets `Disallow` on `/api/`, so we never touch it.**
  We do touch the badge link, since the `README` already shows it live.

## You can build and test the code

```bash
pnpm install
pnpm run lint       # this step runs the `astro check && eslint .` check
pnpm test           # this step runs the `vitest` tests
pnpm run coverage   # this step needs 100% coverage, or it fails
pnpm run build      # this step runs the `astro check && astro build` build
pnpm run build:data # it builds `servers.json` again and needs `gh auth login`
```

The code needs `Node 24+`, `Astro 7` and `TypeScript 6`.
`Vitest 5` runs the tests and holds the code at 100% coverage.
`ESLint 10` checks the code with `typescript-eslint` `strictTypeChecked`.
It also checks the code with `unicorn/all`, `sonarjs` and `perfectionist`.
At run time, the code needs just `Astro` (to build) and `@kuhyx/web-ui`.
It needs no UI framework.

We pin `TypeScript` at version `6.0`.
We do not move it to `7.x`.
The `typescript-eslint` tool needs `typescript <6.1.0`.
With `7.x`, we would lose each rule that knows the types.
That loss would cost more than the new `Go` build tool would gain.

## The `MIT` licence sets the terms

This code has the `MIT` licence.
Three groups own the base data.

- The [`awesome-mcp-servers`](https://github.com/punkpeye/awesome-mcp-servers) list owns one part.
- The folks who add to that list own that part too.
- `GitHub` owns one part.
- [`Glama`](https://glama.ai/mcp) owns one part.
