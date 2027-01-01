# Study Runner

**[Try the demo](https://studyrunner-lemi27.vercel.app/demo)**: one tap, no account
needed. Or [open the app](https://studyrunner-lemi27.vercel.app/) and sign up.

An endless runner made of your own flashcards. You run down a notebook-paper
road on a giant desk, dodge stationery, and stop at **study gates**: three
doors, one right answer, no timer.

![The runner on the notebook road](client/public/cover.jpg)

## What it does

- **One button.** Home starts today's run, picked from cards that are due or
  that you keep missing, across all your courses. A run takes 3 to 5 minutes.
- **A 3D game.** Three lanes, jump, slide, coins, and speed that builds. Swipe on
  a phone; arrow keys or WASD on a computer. Three lives.
- **Misses come back.** A wrong answer shows the right one, returns later in the
  same run, and comes back the next day.
- **Reasons to return.** A small daily goal, a streak that forgives a missed day,
  and coins that unlock characters and worlds. Right answers pay far more than
  dodging.
- **Exam mode.** Choose lectures and a date, see the countdown, and get runs
  weighted towards weak cards.
- **Fast card entry.** Paste many cards at once and fix them in a preview. "Copy
  AI prompt" gives you a prompt to paste into Claude or Gemini with your notes.
  The app itself never calls an AI service.
- **Installs on your home screen,** and keeps unfinished and unsent runs on the
  device until the server has them.

## The demo

`/demo` gives each visitor their own guest account with a sample Math course of 50
cards, past runs, a streak, an exam and some coins. Opening it again in the same browser
continues the same guest. It never replaces a real account that is logged in.
Guests are deleted seven days after they start; the server checks when it starts
and every hour, and only ever deletes accounts marked `isGuest`. One address can
start 40 demos an hour (`GUEST_LIMIT` changes that).

## Run it locally

Needs Node 24. No Docker is needed; the database comes from npm.

    cd server
    npm install
    cp .env.example .env        # then set JWT_SECRET to any long random text
    npm run db                  # terminal 1: a private Postgres on this machine
    npm run migrate             # once, and after pulling new migrations
    npm run dev                 # terminal 2: API on http://localhost:3000
    npm run demo                # once: a demo account with the same sample data

    cd client
    npm install
    npm run dev                 # terminal 3: app on http://localhost:5173

`npm run demo` prints the login, and `npm run demo -- --reset` puts that account
back to the start. It is for local testing and refuses to run in
production or on another machine's database. Any new account can also add the demo course
from its home screen.

### On your phone, from this machine

    ./scripts/phone.sh

It builds the app and serves it on this machine's Tailscale address, which it
prints. Only devices on your Tailscale network can open it, and it refuses to
start unless `server/.env` points at a local database.

## Tests

    cd server && npm test       # API, ownership, scheduling, rewards, streaks
    cd client && npm test       # game rules, importer, saving runs, swipes
    cd client && npm run e2e    # the built app in a browser, phone and desktop

The server tests create and delete their own database. The game tests have a bot
play hundreds of runs to prove every obstacle pattern can be survived. The browser
tests build both halves and run them on a throwaway database; they need
`npm install` in `server` and, once, `npx playwright install --only-shell chromium`
in `client`. GitHub Actions runs all three on every push to `main` or `overhaul`
and on pull requests.

## Deploy

The API and Postgres are on Railway, the client on Vercel. Merging to `main`
deploys both if they are connected to this repository.

The server applies new migrations each time it starts, before it takes requests,
and stops if that fails. Migrations only ever add things, so the previous version still works on the new database.

**1. Back up the production database.** Copy `DATABASE_PUBLIC_URL` from the
Postgres service's Variables on Railway. The leading space keeps the address out
of most shells' history.

     pg_dump "PASTE_THE_URL_HERE" -Fc -f ~/study-runner-$(date +%F).dump
    pg_restore -l ~/study-runner-$(date +%F).dump | grep "TABLE DATA"

The second command must list your tables. Don't go on if it doesn't.

**2. Check the settings.**

| Where | Setting | Value |
| --- | --- | --- |
| Railway, API service | Root directory | `server` |
| | Start command | empty, `npm start` or `node dist/index.js` |
| | Variables | `DATABASE_URL`, `JWT_SECRET`, `ALLOWED_ORIGINS` |
| Vercel | Root directory | `client` |
| | `VITE_API_URL` | the API's full address, no slash at the end |

**3. Merge into `main`** and wait for both deployments. Railway's log should say
"All migrations have been successfully applied", then "Server listening".

**4. Check it.** Open `/health` on the API, log in with your normal account, see
that your courses are there, and finish one run. Open `/demo` in a private window. Then open `/health/ip` on Wi-Fi
and on mobile data: each should show that connection's own address. If both show
the same one, everybody shares one login limit, and `server/src/lib/clientIp.ts`
needs to read the address from somewhere else. Nothing else is affected.

**To undo it,** redeploy the previous version on Railway and Vercel. The new
tables can stay. Restore the backup only if data was damaged, and into a new,
empty database first:

    pg_restore --no-owner -d "NEW_EMPTY_DATABASE_URL" ~/study-runner-DATE.dump

## How it's built

    client/          React, Vite, Tailwind, three.js
      src/game/      the rules (no clock, canvas or sound), and view/, which draws them
      src/lib/       API calls, runs waiting to be sent, the card importer
    server/          Express, Prisma, PostgreSQL
      src/routes/    one file per part of the API
      src/study/     what is due, which cards to pick, coins, streaks
    scripts/phone.sh serve the app to your own phone

- [DECISIONS.md](DECISIONS.md): why things are the way they are
- [DESIGN.md](DESIGN.md): the look, and its rules
- [CREDITS.md](CREDITS.md): sources and licences
- [PROGRESS.md](PROGRESS.md): what is done and what isn't

## Not built

Password reset by email, notifications, and playing with classmates.
