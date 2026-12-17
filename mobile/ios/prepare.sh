#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
npm run build --prefix ../../web
mkdir -p public
find public -mindepth 1 -maxdepth 1 -exec rm -rf -- {} +
cp -R ../../web/dist/. public/
# One local origin only: no dev-server URL or remote fallback.
./node_modules/.bin/cap sync ios
node verify-bundle.mjs
