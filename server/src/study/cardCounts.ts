import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";

// Counted by the database, so thousands of cards needn't be sent here first.

/** The same rule as isWeak in schedule.ts. A test holds them together. */
const WEAK = Prisma.sql`f."missCount" > 0 AND f."rightInARow" < 2`;

/** How many of a player's cards are new, due and weak. */
export async function countCards(userId: string, now: Date) {
  const [counts] = await prisma.$queryRaw<
    [{ total: number; new: number; due: number; weak: number }]
  >`
    SELECT count(*)::int AS total,
      count(*) FILTER (WHERE f."dueAt" IS NULL)::int AS new,
      count(*) FILTER (WHERE f."dueAt" <= ${now})::int AS due,
      count(*) FILTER (WHERE ${WEAK})::int AS weak
    FROM "Flashcard" f
    JOIN "Lecture" l ON l.id = f."lectureId"
    JOIN "Course" c ON c.id = l."courseId"
    WHERE c."userId" = ${userId}`;
  return counts;
}

/** How ready a player is for each of their exams. Exams without cards are left out. */
export async function countExamCards(userId: string) {
  const rows = await prisma.$queryRaw<
    { examId: string; total: number; unseen: number; weak: number }[]
  >`
    SELECT e.id AS "examId", count(*)::int AS total,
      count(*) FILTER (WHERE f."reviewCount" = 0)::int AS unseen,
      count(*) FILTER (WHERE ${WEAK})::int AS weak
    FROM "Exam" e
    JOIN "ExamLecture" el ON el."examId" = e.id
    JOIN "Flashcard" f ON f."lectureId" = el."lectureId"
    WHERE e."userId" = ${userId}
    GROUP BY e.id`;
  return new Map(
    rows.map(({ examId, total, unseen, weak }) => [
      examId,
      { total, unseen, weak, solid: total - unseen - weak },
    ]),
  );
}
