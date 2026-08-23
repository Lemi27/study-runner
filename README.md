# Study Tool

A gamified studying app built as an endless-runner game, not a quiz with a game skin. Studying is the input mechanic, not the framed point of opening the app: you run, dodge obstacles, and periodically hit a **study gate** — gameplay pauses for an untimed flashcard question. Any mistake, a wrong answer or a collision, ends the session immediately: a single-life, arcade-style run rather than a shared hearts pool.

The goal is to make studying feel as engaging as the habits it competes with (social media, gaming), borrowing short bite-sized sessions and a "beat your best run" personal-bests loop from apps like Duolingo, scoped down for MVP.

## Status

Early development (pre-MVP). Course, Lecture, Flashcard, and GameSession CRUD API routes are all complete and tested. Hand-rolled JWT auth (register/login, bcrypt password hashing) is also complete, and every route now requires auth and enforces per-user ownership. Hosting is decided (see Tech Stack). The frontend walking skeleton (React + Vite + Tailwind, talking to the live API) is up; building out the actual app is next.

## MVP Scope

- Course and lecture organization, with **manual flashcard entry** (free and unlimited)
- Flat lecture list per course: each lecture becomes a playable node
- Endless-runner gameplay with study gates; any wrong answer or collision ends the session immediately
- Each session tracks `correctAnswers`/`totalQuestions`; chasing your own best count per lecture is the replay incentive
- Accounts, and a stats/profile screen

AI-generated flashcards (from uploaded slides/notes) and exam mode (combining multiple lectures into one weighted session) are planned as post-MVP fast-follows.

## Tech Stack

Full TypeScript stack:

- **Web:** React + Vite + TypeScript + Tailwind CSS, responsive and touch-friendly for MVP (mobile play is via browser, not a native app)
- **Mobile (future):** React Native via Expo, built only once the web version proves the core loop is worth a native app
- **Backend:** Express (Node.js) + TypeScript
- **Database:** PostgreSQL + Prisma ORM, running locally via Docker during development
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
