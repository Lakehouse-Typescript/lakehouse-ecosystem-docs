#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

for repo in arrow-typescript s3-platform opendal-typescript airflow-typescript \
  airflow-typescript/providers/aws airflow-typescript/providers/s3 daft-typescript \
  datafusion-typescript mysql-protocol lance-typescript doris-typescript; do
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
