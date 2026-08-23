# Study Tool

A gamified studying app built as an endless-runner game, not a quiz with a game skin. Studying is the input mechanic, not the framed point of opening the app: you run, dodge obstacles, and periodically hit a **study gate** — gameplay pauses for an untimed flashcard question. Any mistake, a wrong answer or a collision, ends the session immediately: a single-life, arcade-style run rather than a shared hearts pool.

The goal is to make studying feel as engaging as the habits it competes with (social media, gaming), borrowing short bite-sized sessions and a "beat your best run" personal-bests loop from apps like Duolingo, scoped down for MVP.

## Status

Early development (pre-MVP). Course, Lecture, and Flashcard CRUD API routes are complete and tested; GameSession routes are next.

## MVP Scope

- Course and lecture organization, with **manual flashcard entry** (free and unlimited)
- Flat lecture list per course: each lecture becomes a playable node
- Endless-runner gameplay with study gates; any wrong answer or collision ends the session immediately
- Each session tracks `correctAnswers`/`totalQuestions`; chasing your own best count per lecture is the replay incentive
- Accounts, and a stats/profile screen

AI-generated flashcards (from uploaded slides/notes) and exam mode (combining multiple lectures into one weighted session) are planned as post-MVP fast-follows.

## Tech Stack

Full TypeScript stack:

- **Web:** React + Vite + TypeScript
- **Mobile (future):** React Native via Expo
- **Backend:** Express (Node.js) + TypeScript
- **Database:** PostgreSQL + Prisma ORM, running locally via Docker during development
- **AI integration (future phase):** Anthropic/OpenAI SDK for lecture-to-flashcard generation

## Project Structure

```
server/   Express API + Prisma schema/migrations
```

Frontend and mobile clients have not been scaffolded yet.
