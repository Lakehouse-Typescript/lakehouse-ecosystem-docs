#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for repo in arrow-typescript datafusion-typescript datasketches deequ-typescript substrait-typescript velox-typescript; do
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
