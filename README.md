# Study Tool

A gamified studying app built as an endless-runner game, not a quiz with a game skin. Studying is the input mechanic, not the framed point of opening the app: you run, dodge obstacles, and periodically hit a **study gate** — gameplay pauses for an untimed flashcard question, a correct answer resumes the run with a reward, a wrong answer (or a collision) costs a heart.

The goal is to make studying feel as engaging as the habits it competes with (social media, gaming), using the same habit-loop mechanics that make apps like Duolingo sticky: streaks, hearts, XP, and short bite-sized sessions.

## Status

Early development (pre-MVP). Currently in the Implementation phase — data model and local database are set up; the API layer is next.

## MVP Scope

- Course and lecture organization, with **manual flashcard entry** (free and unlimited)
- Dynamic level map: each lecture becomes a playable node
- Endless-runner gameplay with hearts, study gates, and star ratings per lecture
- Replaying a lecture to improve its stars doubles as spaced repetition
- Basic streaks, XP, accounts, and a stats/profile screen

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
