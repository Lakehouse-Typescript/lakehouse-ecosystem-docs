#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for repo in arrow-typescript parquet-typescript "delta typescript" kafka-platform \
  protobuf-typescript schema-registry-kafka camel-typescript cassandra-typescript lakehouse-kafka; do
  (
    cd "$root/$repo"
    npm run build
    npm pack --silent --ignore-scripts --pack-destination "$tmp"
  )
done
cp "$here"/{*.mjs,package.json} "$tmp/"
cd "$tmp"
npm install --ignore-scripts --prefer-offline --no-fund --no-audit ./*.tgz
npm start
