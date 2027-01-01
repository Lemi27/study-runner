# Decisions

The big choices behind Study Runner, oldest first.

## Phase 1: foundation

- **Local Postgres from npm.** `npm run db` runs the real Postgres 16 from the
  `embedded-postgres` package, with data in `server/.pgdata`, so nobody needs
  Docker or admin rights to start. `docker-compose.yml` still works instead.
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

## Phase 2: the game

- **The world is a giant desk.** You are a piece of stationery running along a
  notebook-paper road over a cutting mat. It fits a study app and nothing in it
  is borrowed from another game.
- **Plain three.js, everything built in code.** No model or sound files, about
  30 draw calls a frame, and nothing to license beyond one CC0 typeface.
- **Rules are separate from drawing.** `game.ts` has no clock, canvas or sound,
  and all chance comes from a seed. A test bot plays 400 perfect runs to prove
  every pattern can be survived.
- **Colour means action:** yellow = jump, violet = slide under, red = go round.
- **Three answers, not four,** because each is a door in one of three lanes.
  The question itself is a normal panel: 3D text would be hard to read.
- **Runs have a finish line.** Twelve questions, up to three more for misses,
  about four minutes.
- **No real-time shadows.** Soft blobs instead, for phones. If most frames in
  two seconds are slow, quality steps down at the next question and is
  remembered for three days. A phone that holds a steady 30 frames to save
  battery isn't treated as slow.
- **One swipe is one move,** however long. Changing lanes twice takes two swipes
  or a clear turn, so a long flick never overshoots.

## Phase 3: a reason to open it

- **One simple schedule per card.** Right answers push a card out (1, 3, then
  about 2.3 times longer each time); a miss brings it back tomorrow. Only the
  first answer in a run counts, and practising early never delays a card.
- **The streak counts days you met the goal, and forgives one missed day** at a
  time. Two missed days in a row end it. The rule needs no "freeze" items.
- **Days are your phone's calendar days,** sent with each run, so studying at
  23:50 counts for today wherever the server is.
- **Answers pay, dodging barely does.** 20 coins per right answer, 30 for
  finishing, 50 for the daily goal. Road coins are capped at 60 a run and at a
  quarter of what the answers earned.
- **A new `Run` table beside `GameSession`.** Runs across courses have no single
  lecture, and loosening the old table would break the current live app if you
  ever roll back. History shows both.
- **Installable without extra packages:** a manifest and a small hand-written
  service worker that stores the app's files, never your data.

## Phase 4: fast card entry

- **`question :: answer`, one per line,** is the format the AI prompt asks for:
  easy for an AI to get right and easy to fix by hand. The importer also reads
  Quizlet exports, tables, Q:/A: pairs and "term - meaning" lists.
- **Nothing disappears silently.** Lines that weren't cards are listed, and
  repeats are counted.
- **A bulk save is all or nothing,** so a failure never leaves half a lecture.
- **An unfinished import is kept on the phone,** because switching to an AI app
  can make the browser reload the page.
- **Rename and delete sit at the foot of each page,** not in every list row,
  where a thumb could hit them by accident.

## Phase 5: look, review and release

- **The pages are the notebook the game runs on.** White paper, one red margin
  line, ruled rows, and chunky keys to press. No cards, gradients or shadows
  behind boxes. The rules are in DESIGN.md.
- **A run is stored after every answer.** Leaving by the back button counts what
  was answered. After closing the app mid-run, the answers are sent the next
  time it opens; if the phone gave no warning, after ten minutes, in case the
  run is still open in another tab.
- **A run that arrives late never undoes newer progress** on the same card.
- **Lowering the daily goal can complete today for the streak, but pays no
  bonus,** so the setting can't be used to earn coins.
- **Sign-ups are limited to 30 an hour per address,** because a campus network
  can put many people behind one.

## The no-login demo

- **Every visitor gets their own guest,** created by the server, so nobody sees
  or breaks someone else's demo and no password is in the client.
- **The browser remembers its guest apart from the current login.** That's how
  the demo continues after "Leave demo" or a visit to a real account.
- **A guest doesn't turn into a real account.** Sign-up starts empty, because
  sample cards and coins would only be in the way.
- **Cleanup deletes explicitly instead of by database cascade.** It locks the
  account and checks `isGuest` and its start date first, then repeats the
  `isGuest` check in every statement.
- **The quick first question lasts until a guest has answered one.** Someone who
  crashes out before the first gate gets another quick start, or they might
  never see what the app is about.
- **One slow-server message for the whole app:** after six seconds of waiting,
  every page offers "Try again".
- **The sample is arithmetic,** because anyone can answer it without studying
  first. Tests solve all 50 questions again from their text.
- **Sample cards carry their own wrong answers:** pairs from the other
  sample cards, close in size, and balanced so the right one is the smallest,
  middle or biggest number about equally often. Matched by question and answer,
  so people's own cards keep the usual rules.
- **A guest's first run is a fixed list, easy to hard,** for the daily and exam
  buttons. A run of one lecture asks that lecture's cards as usual.

## Release

- **The server applies migrations itself**, in `index.ts`, instead of in
  `npm start`. A host with its own start command would have skipped them, and
  every login would have failed on the missing columns. This is safe to automate
  because migrations only add.
- **It first asks the database whether any are missing.** One query takes
  milliseconds, while starting Prisma's tool was most of the wait when a
  sleeping server woke up. The tool still runs, and a failure still stops the
  server, if a migration is missing or failed.
- **Browser tests change the page's surroundings, not the app.** From outside,
  they supply a clear track (high "random" numbers), faster frame times and the
  app's own low picture quality. One test checks the built files for shortcuts.
  The full-run test skips drawing; the demo test draws for real.
- **No automatic retries**, so a test that only sometimes passes gets noticed.

## Speed

- **Pages show what they last loaded, then refresh.** It's kept in memory only,
  under the user's id. Logging in or out and every edit clear all of it: simpler
  than tracking what each edit touches, and never wrong.
- **The database counts cards.** Two counting rules therefore exist in SQL as
  well as in code, and a test compares them.
- **The 3D picture is built after its page is on screen.** Building it takes a
  phone a moment, and the buttons matter more.
