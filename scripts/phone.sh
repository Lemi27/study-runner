#!/usr/bin/env bash
# Optional: serves the built app to your own devices over Tailscale, a private
# network. For everyday phone testing, `npm run dev -- --host` in client/ on the
# same Wi-Fi is enough; this also works away from home, and runs the real build.
#
#   ./scripts/phone.sh      then open the address it prints, with Tailscale on
#
# It builds both halves, starts Postgres if it isn't running, applies migrations,
# and serves on this machine's Tailscale address only. It needs Tailscale, packages
# installed in server/ and client/, and a server/.env that points at a local
# database; otherwise it stops. Ctrl+C stops everything it started.
# PHONE_ADDRESS, PHONE_PORT and API_PORT change where it listens.
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="$HOME/.local/bin:$PATH"

address=${PHONE_ADDRESS:-$(tailscale ip -4 2>/dev/null | head -n1 || true)}
port=${PHONE_PORT:-4173}
api_port=${API_PORT:-3100}
if [ -z "$address" ]; then
  echo "Tailscale isn't running, so there is no private address to serve on." >&2
  exit 1
fi
if ! grep -qE '^DATABASE_URL="?postgresql://[^@]*@(localhost|127\.0\.0\.1)[:/]' server/.env; then
  echo "server/.env doesn't point at a local database. Stopping." >&2
  exit 1
fi

# An exported DATABASE_URL would win over server/.env, so drop it.
unset DATABASE_URL

pids=()
stop() { trap - EXIT; kill "${pids[@]}" 2>/dev/null || true; wait 2>/dev/null || true; }
trap stop EXIT
trap 'exit 0' INT TERM

if ! (exec 3<>/dev/tcp/127.0.0.1/5432) 2>/dev/null; then
  node server/scripts/local-db.mjs & pids+=($!)
  for _ in $(seq 60); do
    (exec 3<>/dev/tcp/127.0.0.1/5432) 2>/dev/null && break
    sleep 0.5
  done
fi

(cd server && npm run -s build && npx prisma migrate deploy >/dev/null)
(cd client && VITE_API_URL= npm run -s build)

(cd server && HOST=127.0.0.1 PORT=$api_port exec node dist/index.js) & pids+=($!)
(cd client && API_TARGET="http://127.0.0.1:$api_port" ALLOWED_HOSTS=.ts.net exec node node_modules/vite/bin/vite.js preview --host "$address" --port "$port" --strictPort) & pids+=($!)

echo
echo "On your phone, with Tailscale on, open:  http://$address:$port"
echo
wait -n
