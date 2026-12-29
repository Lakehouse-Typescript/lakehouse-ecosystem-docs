#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
delta=delta-typescript
if [[ ! -f "$root/$delta/package.json" ]]; then delta='delta typescript'; fi
spark=spark-typescript
if [[ ! -f "$root/$spark/package.json" ]]; then spark=spark; fi

for repo in arrow-typescript avro-typescript "$delta" iceberg-catalog iceberg-sql iceberg-typescript \
  lakeflow-typescript openlineage-typescript opensharing-typescript parquet-typescript "$spark" \
  unity-catalog xtable-typescript; do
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
