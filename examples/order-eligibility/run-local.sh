#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for name in chronon datafusion opendal seatunnel sqlglot; do
  (
    cd "$root/$name-typescript"
    npm pack --silent --pack-destination "$tmp"
  )
done
cp "$here/"{package.json,report.mjs} "$tmp/"
cd "$tmp"
npm install --ignore-scripts --prefer-offline --no-audit --no-fund ./*.tgz
npm start
