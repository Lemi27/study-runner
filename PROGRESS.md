# Progress

Branch: `overhaul`. Plan: five phases, tagged `phase-1` to `phase-5`.

## Done

- Phase 1: foundation (tests, CI, rate limits, load errors, runs survive an
  expired login)
- Phase 2: the 3D game
- Phase 3: daily and exam runs, spaced repetition, streak, coins, locker, install
- Phase 4: bulk import, AI prompt, editing everywhere

## Next

- Phase 5: restyle the remaining pages, final review, README

## Known problems

- Whether Railway passes `X-Real-IP` as documented must be checked after deploy
  (open `/health/ip` on two networks).
- Frame rate on a real phone is untested: this machine has no usable GPU for
  headless browsers.

## Resuming

Node lives in `~/.local/opt/node`, linked from `~/.local/bin`.

    cd server && npm run db          # terminal 1: Postgres
    cd server && npm run dev         # terminal 2: API on :3000
    cd client && npm run dev         # terminal 3: app on :5173
    cd server && npm run demo        # once: a local demo account
