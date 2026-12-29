#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

for repo in arrow-typescript airflow-typescript airflow-typescript/providers/http \
  clickhouse-typescript datafusion-typescript mysql-protocol doris-typescript lance-typescript; do
  (
    cd "$root/$repo"
    if [[ $repo == airflow-typescript ]]; then
      npm run build:core
    else
      npm run build
    fi
    npm pack --silent --ignore-scripts --pack-destination "$tmp"
  )
done

cp "$here"/{*.mjs,package.json} "$tmp/"
cd "$tmp"
npm install --ignore-scripts --prefer-offline --no-fund --no-audit ./*.tgz
npm start
