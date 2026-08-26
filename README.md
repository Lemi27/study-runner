# Study Runner

**[Try it live](https://studyrunner-lemi27.vercel.app/)**

A gamified studying app built as an endless-runner game, not a quiz with a game skin. Studying is the input mechanic, not the framed point of opening the app: you run, dodge obstacles, and periodically hit a **study gate** — gameplay pauses for an untimed flashcard question. Any mistake, a wrong answer or a collision, ends the session immediately: a single-life, arcade-style run rather than a shared hearts pool.

The goal is to make studying feel as engaging as the habits it competes with (social media, gaming), borrowing short bite-sized sessions and a "beat your best run" personal-bests loop from apps like Duolingo, scoped down for MVP.

## Status

**MVP complete and deployed.** Backend (Course/Lecture/Flashcard/GameSession CRUD, hand-rolled JWT auth with per-user ownership on every route) and frontend (auth, full CRUD UI, the endless-runner gameplay loop, session history, and an auth-expiry fix) are all built, manually verified end-to-end, and live on Railway (API + Postgres) and Vercel (frontend). Currently in a manual beta-testing phase before returning to next-phase feature work.

## MVP Scope

- Course and lecture organization, with **manual flashcard entry** (free and unlimited)
- Flat lecture list per course: each lecture is a playable node, no connected level-map visual
- Endless-runner gameplay (HTML5 Canvas, 3-lane dodge) with study gates; any wrong answer or collision ends the session immediately
- Study-gate questions are multiple-choice, with wrong-answer options pulled from other flashcards in the same lecture (see Tradeoffs)
- Each session records `correctAnswers`/`totalQuestions`; a per-lecture history list and a "personal best" figure are the replay incentive — no hearts/streaks/XP/coins/star-ratings, no cross-user leaderboard (content isn't standardized across users yet, so raw comparison wouldn't be fair)
- Accounts (email/password), with ownership enforced on every resource

## Tradeoffs Made

Decisions made to ship an MVP quickly, each with a known cost:

- **Wrong-answer options are sibling flashcards' answers, not purpose-built distractors.** A study gate builds its multiple-choice options by grabbing 1–3 *other* flashcards' answers from the same lecture, rather than generating answers actually related to the question being asked. This is cheap (no schema changes, no AI cost) and matches how some existing study apps do it, but it means a distractor can be a non-sequitur — e.g. a numeric answer from an unrelated flashcard showing up as an option for a definition question. Acceptable for MVP since it doesn't block the core loop, but it's a real UX rough edge, not just a hypothetical one.
- **Hand-rolled JWT auth instead of a managed provider** (Clerk/Auth0/Supabase Auth). Slower to build and more can go wrong (password hashing, token handling), but deliberate: the goal was to actually learn how auth works, not just ship it.
- **No AI-generated flashcards.** Manual entry only. Removes an entire subsystem (file parsing, prompting, billing/quota logic) so the actually-unproven part of the app — is the runner+study-gate loop fun/sticky? — could be validated first, cheaply.
- **Simplified single-life gameplay economy.** No hearts, streaks, XP, coins, or star ratings — any mistake ends the run immediately, and the only tracked metric is `correctAnswers`/`totalQuestions` per session. The original design had five separate mini-systems doing this job; cut down to one to stay inside a sane MVP scope.
- **Flat lecture list, no level-map visual.** A connected/branching map was in the original concept sketch but adds frontend complexity with no gameplay payoff for MVP; each lecture is just a node in a list.
- **Session history is a plain chronological list, not a trend view.** The original "leaderboard of self" idea implied week-over-week trend tracking; what's built is a personal-best number plus a raw list of past runs, which lets you eyeball a trend but doesn't compute one.
- **Local Docker Postgres through all of development**, real hosting only at deploy time — kept the dev loop fast and avoided paying for infra before there was anything worth hosting.

## Next Phase

Not part of MVP, roughly in priority order:

- **Better distractor generation** — fix the sibling-answer tradeoff above, e.g. by generating options actually related to the question (likely ties into the AI-generation phase below) rather than pulling arbitrary sibling answers.
- **AI-generated flashcards** from uploaded slides/notes/PDFs, metered usage (dev-side API key + free/paid quota per user, not bring-your-own-key).
- **Exam mode** — combine multiple lectures into one session weighted toward weak cards, aimed directly at fighting cramming.
- **Password reset via email.**
- **Trend/week-over-week analytics** on top of the session history already being recorded.
- **Native mobile app** (React Native via Expo) once the web version proves the core loop is worth a dedicated app.
- **Rooms/multiplayer** with shared content and cross-user leaderboards among classmates in the same class (shared content makes fair comparison possible, unlike solo-authored decks).
- **Notifications** (streak/session reminders).
- Unconfirmed backlog, only if the core loop proves it needs more retention hooks: a persistent collection/loot layer, mastery tiers.

## Tech Stack

Full TypeScript stack:

- **Web:** React + Vite + TypeScript + Tailwind CSS, responsive and touch-friendly (mobile play is via browser, not a native app)
- **Mobile (future):** React Native via Expo, built only once the web version proves the core loop is worth a native app
- **Backend:** Express (Node.js) + TypeScript
- **Database:** PostgreSQL + Prisma ORM
- **AI integration (future phase):** Anthropic/OpenAI SDK for lecture-to-flashcard generation

## Hosting

- **API + Postgres:** Railway (usage-based free tier, no forced database expiration — chosen over Render, whose free Postgres hard-expires after 30 days)
- **Frontend:** Vercel

AWS deployment is a deliberately deferred learning goal for a future project, not this one — see the reasoning in project notes if picking this back up.

## Project Structure

```
server/   Express API + Prisma schema/migrations
client/   React + Vite frontend
```

Mobile client has not been scaffolded yet.
