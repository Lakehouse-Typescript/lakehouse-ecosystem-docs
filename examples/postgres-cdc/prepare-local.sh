#!/usr/bin/env bash
set -euo pipefail

example_dir=$(cd "$(dirname "$0")" && pwd)
source_dir=$(cd "${OPEN_SOURCE_DIR:-$example_dir/../../..}" && pwd)
workspace=$(mktemp -d)
package_dir="$workspace/packages"
mkdir -p "$workspace/sources" "$package_dir"
trap 'rm -rf -- "$workspace"' EXIT

for package in iceberg-typescript iceberg-sql iceberg-catalog lakehouse-kafka lakehouse-mcp debezium; do
  copy="$workspace/sources/$package"
  mkdir "$copy"
  tar -C "$source_dir/$package" \
    --exclude=.git --exclude=node_modules --exclude=dist --exclude=coverage \
    --exclude=.cache --exclude=.venv --exclude=.parity-env --exclude=.npmrc \
    --exclude='.env*' --exclude='*.pem' --exclude='*.key' --exclude='*.tgz' \
    -cf - . | tar -C "$copy" -xf -
  # Keep the local dependency in Iceberg's lockfile, excluding other package archives.
  if [[ $package == iceberg-typescript ]]; then
    for archive in "$source_dir/$package/test/fixtures/arrow/"arrow-typescript-*.tgz; do
      if [[ -f $archive ]]; then
        mkdir -p "$copy/test/fixtures/arrow"
        cp "$archive" "$copy/test/fixtures/arrow/"
      fi
    done
  fi
  cd "$copy"
  npm ci --ignore-scripts --no-audit --no-fund
  case "$package" in
    iceberg-sql|lakehouse-kafka)
      npm install --no-save --package-lock=false --ignore-scripts --no-audit --no-fund \
        "$package_dir"/iceberg-typescript-*.tgz
      ;;
    iceberg-catalog)
      npm install --no-save --package-lock=false --ignore-scripts --no-audit --no-fund \
        "$package_dir"/iceberg-typescript-*.tgz "$package_dir"/iceberg-sql-*.tgz \
        '@cedar-policy/cedar-wasm@>=4.15.0'
      ;;
    lakehouse-mcp)
      npm install --no-save --package-lock=false --ignore-scripts --no-audit --no-fund \
        "$package_dir"/iceberg-typescript-*.tgz "$package_dir"/iceberg-sql-*.tgz
      ;;
  esac
  npm run build
  npm pack --silent --ignore-scripts --pack-destination "$package_dir" > /dev/null
done

cd "$example_dir"
npm install --no-save --ignore-scripts --no-audit --no-fund --package-lock=false "$package_dir"/*.tgz
