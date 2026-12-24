#!/bin/bash
# Builds dist/exodia-companion (the plugin folder), dist/exodia-companion.zip (the same, for a phone)
# and dist/queue-sample.zip (a sample vault to try it in).
set -euo pipefail
cd "$(dirname "$0")"
npx tsc --noEmit
npx vitest run --silent >/dev/null
npm run -s build
rm -rf dist
mkdir -p dist/exodia-companion dist/queue-sample/.obsidian/plugins
cp manifest.json main.js styles.css dist/exodia-companion/
cp -R fixtures/vault/. dist/queue-sample/
cp -R dist/exodia-companion dist/queue-sample/.obsidian/plugins/
echo '["exodia-companion"]' > dist/queue-sample/.obsidian/community-plugins.json
(cd dist && zip -qr -X queue-sample.zip queue-sample -x '*.DS_Store')
(cd dist && zip -qr -X exodia-companion.zip exodia-companion -x '*.DS_Store')
echo "Built dist/exodia-companion, dist/exodia-companion.zip and dist/queue-sample.zip"
