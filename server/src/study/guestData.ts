import { randomBytes } from "node:crypto";
import type { Prisma } from "../generated/prisma/client.js";
import { addDays } from "./days.js";
import { DEMO } from "./demo.js";

// What a demo visitor finds: two weeks into a semester, a week-long streak,
// some cards due and shaky, an exam coming, and coins to spend.

const DAY = 86_400_000;
const COINS = 620; // unlocks Stub now, and Glo after another good run or two

type Standing = "solid" | "due" | "shaky" | "new";
const LETTERS: Record<string, Standing> = { s: "solid", d: "due", w: "shaky", n: "new" };

/** How well each card is known, lecture by lecture. Harder ones go worse. */
const STANDINGS = ["sssssdssws", "sssdsswswd", "ssssdwsddw", "sssssdwsnw", "ssdsnnwnnn"];

/** Past days, newest first. The missed fourth day shows a forgiven gap. */
const HISTORY: { ago: number; mode: "daily" | "lecture" | "exam"; lecture?: number; correct: number; total: number; finished: boolean }[] = [
  { ago: 1, mode: "daily", correct: 11, total: 13, finished: true },
  { ago: 1, mode: "lecture", lecture: 0, correct: 10, total: 12, finished: true },
  { ago: 2, mode: "exam", correct: 9, total: 13, finished: true },
  { ago: 3, mode: "daily", correct: 10, total: 14, finished: true },
  { ago: 3, mode: "lecture", lecture: 3, correct: 9, total: 13, finished: true },
  { ago: 5, mode: "daily", correct: 9, total: 13, finished: true },
  { ago: 5, mode: "lecture", lecture: 4, correct: 3, total: 6, finished: false },
  { ago: 6, mode: "daily", correct: 8, total: 12, finished: true },
  { ago: 6, mode: "lecture", lecture: 1, correct: 7, total: 11, finished: true },
  { ago: 7, mode: "lecture", lecture: 2, correct: 8, total: 13, finished: true },
  { ago: 8, mode: "lecture", lecture: 3, correct: 6, total: 11, finished: true },
];

function schedule(standing: Standing, i: number, now: Date) {
  const inDays = (days: number) => new Date(now.getTime() + days * DAY);
  switch (standing) {
    case "new":
      return {};
    case "shaky":
      return { dueAt: inDays(-0.2 - (i % 2)), intervalDays: 1, ease: 1.9, reviewCount: 4, missCount: 2 + (i % 2), rightInARow: 0, lastReviewedAt: inDays(-1 - (i % 2)) };
    case "due":
      return { dueAt: inDays(-0.1 - (i % 3) * 0.5), intervalDays: 3, ease: 2.35, reviewCount: 2, missCount: 0, rightInARow: 2, lastReviewedAt: inDays(-3 - (i % 3)) };
    case "solid":
      return { dueAt: inDays(1 + (i % 6)), intervalDays: 7, ease: 2.45, reviewCount: 3, missCount: 0, rightInARow: 3, lastReviewedAt: inDays(-1 - (i % 3)) };
  }
}

/** Creates one guest with all of their data. `today` is the visitor's own day. */
export async function createGuest(tx: Prisma.TransactionClient, today: string, now = new Date()) {
  const guest = randomBytes(12).toString("hex");
  const user = await tx.user.create({
    data: {
      // Nobody can log in with this: .invalid is never a real address, and no
      // password matches a hash that isn't one.
      email: `guest-${guest}@guest.invalid`,
      password: "none",
      isGuest: true,
      guestSince: now,
    },
  });
  await addSampleData(tx, user.id, today, now);
  return user;
}

/** Fills an empty account with the sample course, history, exam and coins. */
export async function addSampleData(tx: Prisma.TransactionClient, userId: string, today: string, now = new Date()) {
  // Lists are ordered by id, so number them.
  const batch = randomBytes(12).toString("hex");
  let n = 0;
  const nextId = () => `g${batch}${String(n++).padStart(3, "0")}`;

  const courseId = nextId();
  const lectures = DEMO.lectures.map((lecture) => ({ ...lecture, id: nextId() }));
  const examId = nextId();

  await tx.user.update({ where: { id: userId }, data: { coins: COINS } });
  await tx.course.create({ data: { id: courseId, name: DEMO.name, userId } });
  await tx.lecture.createMany({ data: lectures.map(({ id, name }) => ({ id, name, courseId })) });
  await tx.flashcard.createMany({
    data: lectures.flatMap(({ id: lectureId, cards }, l) =>
      cards.map(([question, answer], i) => ({
        id: nextId(),
        question,
        answer,
        lectureId,
        ...schedule(LETTERS[STANDINGS[l]![i]!]!, i, now),
      })),
    ),
  });
  await tx.exam.create({
    data: { id: examId, userId, courseId, name: "Math Quiz", date: addDays(today, 9) },
  });
  await tx.examLecture.createMany({ data: lectures.map(({ id: lectureId }) => ({ examId, lectureId })) });
  await tx.run.createMany({
    data: HISTORY.map(({ ago, mode, lecture, correct, total, finished }, i) => ({
      clientRunId: `${userId}:sample-${i}`,
      userId,
      mode,
      lectureId: lecture === undefined ? null : lectures[lecture]!.id,
      examId: mode === "exam" ? examId : null,
      correctAnswers: correct,
      totalQuestions: total,
      finished,
      seconds: 14 * total,
      answerCoins: correct * 18,
      trackCoins: correct * 4,
      bonusCoins: finished ? 30 : 0,
      playedAt: new Date(now.getTime() - ago * DAY - i * 60_000),
    })),
  });
  const days = [...new Set(HISTORY.map((h) => h.ago))];
  await tx.studyDay.createMany({
    data: days.map((ago) => {
      const runs = HISTORY.filter((h) => h.ago === ago);
      return {
        userId,
        day: addDays(today, -ago),
        answered: runs.reduce((sum, r) => sum + r.total, 0),
        correct: runs.reduce((sum, r) => sum + r.correct, 0),
        goalMet: true,
      };
    }),
  });
}
