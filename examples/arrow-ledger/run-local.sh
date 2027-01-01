#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cd "$tmp"
"${PYTHON:-python3}" "$here/write.py"
for repo in arrow-typescript ducklake-typescript trino-typescript spark-sql iceberg-sql; do
  (cd "$root/$repo" && npm pack --silent --pack-destination "$tmp")
done
cp "$here/read.mjs" .
npm install --prefix "$tmp" --ignore-scripts --no-audit --no-fund --no-save 'apache-arrow@>=21' ./*.tgz
node read.mjs
