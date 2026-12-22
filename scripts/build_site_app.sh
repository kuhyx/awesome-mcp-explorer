#!/bin/bash
# Build the browser version for https://kuhy.duckdns.org/apps/awesome-mcp-explorer/.
# The explorer is already static: the dataset (public/servers.json, collected from
# public sources) ships with it and presets stay in the visitor's browser.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
[[ -d node_modules ]] || pnpm install --frozen-lockfile
export SITE_APP=1 SITE_BASE="${SITE_BASE:-/apps/awesome-mcp-explorer/}"
pnpm exec astro build --outDir build/site
cp scripts/site_app_notice.txt build/site/NOTICE.txt
