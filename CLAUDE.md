## Commands

- run: `./run.sh` (`--build` serves `astro build` via `astro preview`)
- test: `pnpm run test`
- nightly: `pnpm run test && pnpm run build`
- test-changed: `scripts/test_changed.sh`
- lint: n/a: dropped (kuhy, 2026-11-27)
- coverage: n/a: dropped (kuhy, 2026-11-27)
- coverage-gaps: n/a: dropped (kuhy, 2026-11-27)
- check: `pnpm exec astro check`
- deploy: none (static site not hosted yet: no Caddy block, no unit, its domain does not resolve; see scripts/lib/site/site-config.ts)
