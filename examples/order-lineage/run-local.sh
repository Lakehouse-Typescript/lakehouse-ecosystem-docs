#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
demo=$(mktemp -d)
trap 'rm -rf "$demo"' EXIT
for repo in arrow-typescript arrow-flight datafusion-typescript dbt-typescript flink-typescript lakeflow-typescript marquez-typescript openlineage-typescript parquet-typescript rocksdb-typescript; do
  (
    cd "$root/$repo"
    npm run build
    npm pack --ignore-scripts --silent --pack-destination "$demo"
  )
done
cp "$here/"*.mjs "$here/package.json" "$demo/"
cd "$demo"
npm install --ignore-scripts --prefer-offline --no-audit --no-fund ./*.tgz
npm start
