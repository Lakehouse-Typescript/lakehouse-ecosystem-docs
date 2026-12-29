#!/usr/bin/env bash
# Use the current sibling builds in an isolated example directory.
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
demo=$(mktemp -d)
trap 'rm -rf "$demo"' EXIT
for repo in arrow-typescript arrow-flight avro-typescript parquet-typescript datafusion-typescript flink-typescript rocksdb-typescript; do
  (
    cd "$root/$repo"
    npm run build
    npm pack --ignore-scripts --silent --pack-destination "$demo"
  )
done
cp "$here/leaderboard.mjs" "$here/package.json" "$demo/"
cd "$demo"
npm install --ignore-scripts --no-audit --no-fund ./*.tgz
node leaderboard.mjs
