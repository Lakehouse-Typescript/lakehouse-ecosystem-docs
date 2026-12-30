#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
storage=s3-typescript
if [[ ! -f "$root/$storage/package.json" ]]; then storage=s3-platform; fi

for repo in arrow-typescript parquet-typescript "$storage" opendal-typescript lakehouse-mcp; do
  (
    cd "$root/$repo"
    npm run build
    npm pack --silent --ignore-scripts --pack-destination "$tmp"
  )
done
cp "$here"/{report.mjs,package.json} "$tmp/"
cd "$tmp"
npm install --ignore-scripts --no-audit --no-fund ./*.tgz
npm start
