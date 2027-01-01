# Study Runner

**[Try the demo](https://studyrunner-lemi27.vercel.app/demo)**: one tap, no account
needed.

A 3D endless runner made of your own flashcards. You run down a notebook-paper
road on a giant desk, dodge stationery, and stop at **study gates**: three doors,
one right answer, no timer.

![The runner on the notebook road](client/src/assets/cover.jpg)

## What it does

- **One button starts today's run,** picked from the cards that are due or that
  you keep missing.
- **Misses come back** later in the same run, and again the next day.
- **Daily goal, streak and coins.** Coins unlock characters and worlds.
- **Exam mode** counts down to the date and favours weak cards.
- **Bulk import.** Paste many cards at once and fix them in a preview.
- **Works on phone and computer:** swipe, or use the arrow keys.

## Tech stack

| | |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| 3D game | three.js, with models and sound made in code |
| Backend | Node.js, Express 5, TypeScript |
| Database | PostgreSQL, Prisma |
| Testing | Vitest, Supertest, Playwright |
| CI | GitHub Actions |
| Hosting | Vercel (client), Railway (API and database) |

## Engineering highlights

- **Game rules are separate from drawing.** [`game.ts`](client/src/game/game.ts)
  knows nothing about three.js, sound or the clock, and gets its randomness passed
  in. Tests replay runs from a seed, and a bot plays hundreds of them to prove
  every obstacle pattern can be survived.
- **Spaced repetition.** [`schedule.ts`](server/src/study/schedule.ts) brings a
  missed card back the next day and a known one after ever longer gaps. Practising
  early never pushes a card further away.
- **Runs survive a lost connection.** Each run is
  [saved on the device](client/src/lib/pendingRuns.ts) after every answer and sent
  when the server can be reached. Its id makes sure a resent run counts once.
- **The demo gives every visitor a private guest account,** deleted after seven
  days. The [cleanup](server/src/lib/guestCleanup.ts) locks each account and checks
  that it is a guest before deleting anything.
- **End-to-end tests use the real built app.** Playwright runs the client and API
  on a throwaway database, at phone and desktop sizes, on every push to `main` and
  every pull request.

## Run it locally

Needs Node 24. The database comes from npm, so Docker isn't needed.

    cd server
    npm install
    cp .env.example .env        # then set JWT_SECRET to any long random text
    npx prisma generate         # create the database client
    npm run db                  # terminal 1: Postgres; leave it running
    npm run migrate             # terminal 2: create the tables
    npm run demo                # optional: a local account with sample data
    npm run dev                 # API on http://localhost:3000

    cd client                   # terminal 3
    npm install
    npm run dev                 # app on http://localhost:5173

**On your phone:** connect it to the same Wi-Fi as your computer, start the client
with `npm run dev -- --host`, and open the "Network" address it prints. Everyone on
that network can open it too, so only do this on one you trust.

## Tests

    cd server && npm test       # API, ownership, scheduling, rewards, guests
    cd client && npm test       # game rules, importer, saving runs, swipes
    cd client && npm run e2e    # the built app in a browser

The server and browser tests make their own temporary database. Before the first
`e2e`, set up the server as above and run
`npx playwright install --only-shell chromium` in `client`.

## Known limits

- Frame rate hasn't been measured on real phones. The game lowers its picture
  quality by itself when frames are slow.
- There is no password reset by email yet.

## More

- [docs/DEPLOY.md](docs/DEPLOY.md): deploying, backups and rolling back
- [DECISIONS.md](DECISIONS.md): why things are the way they are
- [DESIGN.md](DESIGN.md): the look, and its rules
- [CREDITS.md](CREDITS.md): sources and licences
