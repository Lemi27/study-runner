# Progress

Branch: `overhaul`. Plan: five phases, tagged `phase-1` to `phase-5`.

## Done

- Phase 1: foundation (tests, CI, rate limits, load errors, runs survive an
  expired login)
- Phase 2: the 3D game
- Phase 3: daily and exam runs, spaced repetition, streak, coins, locker, install
- Phase 4: bulk import, AI prompt, editing everywhere
- Phase 5: every page restyled, two reviews and their fixes, README
- No-login demo: `/demo`, guest accounts, cleanup after seven days
- The upgrade was rehearsed on a copy: old version with data, backup, new
  version, back to the old version. Nothing was lost.
- Browser tests (`client/e2e`), a security check, and migrations on every start

## Released

Merged into `main` as `8f00526`; the version before it is tagged `before-overhaul`.
Live and checked in a browser: `/demo`, a run, `/health` and `/health/ip`.

## Next

- Nothing planned. See README.md for what isn't built.

## Known problems

- Whether Railway passes `X-Real-IP` as documented still needs checking
  (open `/health/ip` on two networks).
- Frame rate on a real phone is untested: this machine has no usable GPU for
  headless browsers. Sound, swipe feel and installing are also untested on one.
- Offline opening needs https. The address from `scripts/phone.sh` is plain
  http, so it only works once the app is on Vercel.

## Resuming

Node lives in `~/.local/opt/node`, linked from `~/.local/bin`.

    cd server && npm run db          # terminal 1: Postgres
    cd server && npm run dev         # terminal 2: API on :3000
    cd client && npm run dev         # terminal 3: app on :5173
    cd server && npm run demo        # once: a local demo account
