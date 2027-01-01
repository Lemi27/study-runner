# Deploying

The API and Postgres are on Railway, the client on Vercel. Merging to `main`
deploys both if they are connected to this repository.

The server applies new migrations each time it starts, before it takes requests,
and stops if that fails. Migrations only ever add things, so the previous version
still works on the new database.

## 1. Back up the production database

Copy `DATABASE_PUBLIC_URL` from the Postgres service's Variables on Railway. The
leading space keeps the address out of most shells' history.

     pg_dump "PASTE_THE_URL_HERE" -Fc -f ~/study-runner-$(date +%F).dump
    pg_restore -l ~/study-runner-$(date +%F).dump | grep "TABLE DATA"

The second command must list your tables. Don't go on if it doesn't.

## 2. Check the settings

| Where | Setting | Value |
| --- | --- | --- |
| Railway, API service | Root directory | `server` |
| | Start command | empty, `npm start` or `node dist/index.js` |
| | Variables | `DATABASE_URL`, `JWT_SECRET`, `ALLOWED_ORIGINS` |
| Vercel | Root directory | `client` |
| | `VITE_API_URL` | the API's full address, no slash at the end |

## 3. Merge

Merge into `main` and wait for both deployments. Railway's log should say
"Server listening". If the merge has new migrations, "All migrations have been
successfully applied" comes before it.

## 4. Check it

- Open `/health` on the API.
- Log in with your normal account, see that your courses are there, and finish
  one run.
- Open `/demo` in a private window.
- Open `/health/ip` on Wi-Fi and on mobile data. Each should show that
  connection's own address. If both show the same one, everybody shares one login
  limit, and `server/src/lib/clientIp.ts` needs to read the address from somewhere
  else. Nothing else is affected.

## Rolling back

Redeploy the previous version on Railway and Vercel. The new tables can stay.
Restore the backup only if data was damaged, and into a new, empty database first:

    pg_restore --no-owner -d "NEW_EMPTY_DATABASE_URL" ~/study-runner-DATE.dump
