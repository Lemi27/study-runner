# Decisions

The big choices behind the overhaul, newest phase last.

## Phase 1: foundation

- **Local Postgres from npm.** hp-server has no Docker, Postgres or sudo, so
  `npm run db` runs the real Postgres 16 from the `embedded-postgres` package,
  with data in `server/.pgdata`. `docker-compose.yml` still works instead.
- **Tests make their own throwaway database** and always overwrite
  `DATABASE_URL`, so they cannot reach a real one. CI runs the same way.
- **Migrations can only add.** `npm run migrate:new` refuses to write SQL that
  drops, renames or deletes.
- **Rate limits use `X-Real-IP` on Railway, `trust proxy` elsewhere.** Railway
  staff say their edge always overwrites `X-Real-IP`, but accounts of its hop
  count conflict. `GET /health/ip` shows which address the server sees for you.
- **Logins last 30 days and renew on every open** (was 1 hour). An app meant for
  most days can't ask for a password each time. The cost: a stolen token works
  for longer. Successful logins no longer count towards the limit.
- **Runs are saved on the device first**, then sent, and removed once the server
  confirms. Each run has an id, so sending it twice stores it once.
- **One address for app and API.** The client calls `/api`, proxied locally.
  Production still sets `VITE_API_URL`.
