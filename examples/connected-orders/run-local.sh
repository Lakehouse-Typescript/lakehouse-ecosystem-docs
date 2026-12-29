#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{connected-orders,evolving-orders}
for repo in arrow-typescript parquet-typescript "delta typescript" kafka-platform \
  protobuf-typescript schema-registry-kafka camel-typescript cassandra-typescript lakehouse-kafka \
  datafusion-typescript datasketches deequ-typescript substrait-typescript velox-typescript; do
  (
    cd "$root/$repo"
    npm run build
    npm pack --silent --ignore-scripts --pack-destination "$tmp"
  )
done
cp "$here/report.mjs" "$tmp/connected-orders/"
cp "$here/../evolving-orders/broker.mjs" "$tmp/evolving-orders/"
cp "$here/package.json" "$tmp/"
cd "$tmp"
npm install --ignore-scripts --prefer-offline --no-fund --no-audit ./*.tgz
npm start
