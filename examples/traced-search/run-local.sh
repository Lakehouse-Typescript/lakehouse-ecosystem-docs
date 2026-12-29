#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for repo in pandas-typescript numpy-typescript ray-typescript pytorch-typescript scipy-typescript \
  qdrant-typescript opentelemetry-typescript prometheus-ts greptime-db grafana-typescript; do
  (
    cd "$root/$repo"
    npm run build
    npm pack --ignore-scripts --silent --pack-destination "$tmp"
  )
done
cp "$here/"*.mjs "$here/package.json" "$tmp/"
cd "$tmp"
npm install --ignore-scripts --prefer-offline --no-fund --no-audit ./*.tgz
npm start
npm run check:layouts
