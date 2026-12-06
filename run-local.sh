#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  echo 'Install Node.js 22 and npm first.' >&2; exit 1
fi
if [[ $(node -p 'process.versions.node.split(".")[0]') != 22 ]]; then
  echo 'Use Node.js 22 (the version configured for CI).' >&2; exit 1
fi
npm ci --no-audit --fund=false
if [[ ! -f expenses.db ]]; then
  npm run seed
else
  echo 'Existing demo database retained. Run npm run seed separately to reset it.'
fi
export JWT_SECRET="$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))')"
echo 'Open http://127.0.0.1:3001 (local demo only).'
exec npm start
