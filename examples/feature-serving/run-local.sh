#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
root=${WORKSPACE:-$(cd "$here/../../.." && pwd)}
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for repo in arrow-typescript parquet-typescript hudi-typescript sklearn-typescript xgboost-typescript mlflow-typescript; do
  (
    cd "$root/$repo"
    npm run build
    npm pack --ignore-scripts --silent --pack-destination "$tmp"
  )
done
cp "$here/"{package.json,serve.mjs,model.mjs} "$tmp/"
cd "$tmp"
npm install --ignore-scripts --prefer-offline --no-audit --no-fund ./*.tgz
npm start
