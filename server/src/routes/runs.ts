import { Router } from "express";
import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";
import { cleanText } from "../lib/text.js";
import { requireAuth } from "../middleware/auth.js";
import { chooseDue, chooseForExam } from "../study/choose.js";
import { isDay } from "../study/days.js";
import { closeAnswers, pickFirstRun } from "../study/demo.js";
import {
  answerCoins,
  finishCoins,
  GOAL_BONUS,
  trackCoins,
  type Answer,
} from "../study/rewards.js";
import { afterRun, type Schedule } from "../study/schedule.js";
import { readHome } from "./me.js";

export const runsRouter = Router();
runsRouter.use(requireAuth);

const MODES = ["daily", "lecture", "exam"];
const MAX_ANSWERS = 40;
const POOL_LIMIT = 240;

const cardFields = {
  id: true,
  question: true,
  answer: true,
  lectureId: true,
  lecture: { select: { courseId: true, name: true, course: { select: { name: true } } } },
} as const;

type FoundCard = {
  id: string;
  question: string;
  answer: string;
  lectureId: string;
  lecture: { courseId: string; name: string | null; course: { name: string } };
};

/** A demo guest's set first run, or null when it doesn't apply. */
async function firstRun(userId: string, within: object): Promise<FoundCard[] | null> {
  const guest = await prisma.user.count({ where: { id: userId, isGuest: true } });
  if (guest === 0) return null;
  return pickFirstRun(await prisma.flashcard.findMany({ where: { lecture: within }, select: cardFields }));
}

function forGame({ id, question, answer, lectureId, lecture }: FoundCard) {
  return {
    id,
    question,
    answer,
    lectureId,
    courseId: lecture.courseId,
    // Sample cards bring wrong answers of a similar size.
    wrong: closeAnswers(question, answer),
    source: `${lecture.course.name}, ${lecture.name ?? "Untitled lecture"}`,
  };
}

/** All the game needs of a card that only lends its answer as a wrong option. */
function forPool({ question, answer, lectureId, lecture }: FoundCard) {
  return { question, answer, lectureId, courseId: lecture.courseId };
}

/** Cards whose answers may be used as wrong options, closest ones first. */
async function findPool(userId: string, chosen: FoundCard[]) {
  const lectureIds = [...new Set(chosen.map((c) => c.lectureId))];
  const courseIds = [...new Set(chosen.map((c) => c.lecture.courseId))];
  const own = { lecture: { course: { userId } } };
  const near = await prisma.flashcard.findMany({
    where: { ...own, lectureId: { in: lectureIds } },
    select: cardFields,
    take: POOL_LIMIT,
  });
  if (near.length >= POOL_LIMIT / 2) return near;
  const rest = { id: { notIn: near.map((c) => c.id) } };
  const wider = await prisma.flashcard.findMany({
    where: { ...rest, lecture: { courseId: { in: courseIds }, course: { userId } } },
    select: cardFields,
    take: POOL_LIMIT - near.length,
  });
  const pool = [...near, ...wider];
  if (pool.length >= 24) return pool;
  const others = await prisma.flashcard.findMany({
    where: { ...own, id: { notIn: pool.map((c) => c.id) } },
    select: cardFields,
    take: 60,
  });
  return [...pool, ...others];
}

/** Picks the cards for a run: ?mode=daily, or lecture / exam with an id. */
runsRouter.get("/next", async (req, res) => {
  const { mode, id } = req.query;
  const userId = req.userId!;
  let within: object;
  let title = "Today's run";

  if (mode === "daily") {
    within = { course: { userId } };
  } else if (mode === "lecture" && typeof id === "string") {
    const lecture = await prisma.lecture.findFirst({ where: { id, course: { userId } } });
    if (lecture === null) return res.status(404).json({ error: "This lecture no longer exists" });
    within = { id, course: { userId } };
    title = lecture.name ?? "Untitled lecture";
  } else if (mode === "exam" && typeof id === "string") {
    const exam = await prisma.exam.findFirst({ where: { id, userId } });
    if (exam === null) return res.status(404).json({ error: "This exam no longer exists" });
    within = { course: { userId }, exams: { some: { examId: id } } };
    title = exam.name;
  } else {
    return res.status(400).json({ error: "Unknown kind of run" });
  }

  if (req.query.first === "1") {
    const set = await firstRun(userId, within);
    if (set !== null) {
      const pool = await findPool(userId, set);
      return res.json({ title, inOrder: true, cards: set.map(forGame), pool: pool.map(forPool) });
    }
  }

  const now = new Date();
  const cards = await prisma.flashcard.findMany({
    where: { lecture: within },
    select: {
      id: true,
      dueAt: true,
      reviewCount: true,
      missCount: true,
      rightInARow: true,
    },
  });
  const choose = mode === "exam" ? chooseForExam : chooseDue;
  const ids = choose(cards, now, Math.random).map((c) => c.id);
  const chosen = await prisma.flashcard.findMany({
    where: { id: { in: ids } },
    select: cardFields,
  });
  const pool = chosen.length === 0 ? [] : await findPool(userId, chosen);
  res.json({ title, cards: chosen.map(forGame), pool: pool.map(forPool) });
});

function readAnswers(value: unknown): Answer[] | null {
  if (!Array.isArray(value) || value.length > MAX_ANSWERS) return null;
  const ok = value.every(
    (a) => typeof a?.cardId === "string" && typeof a?.correct === "boolean",
  );
  return ok ? value.map(({ cardId, correct }) => ({ cardId, correct })) : null;
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < 100_000;
}

type Scheduled = Schedule & { id: string; lastReviewedAt: Date | null };

/** Stores every card's new schedule in one statement. */
async function saveSchedules(tx: Prisma.TransactionClient, cards: Scheduled[]) {
  if (cards.length === 0) return;
  await tx.$executeRaw`
    UPDATE "Flashcard" AS card
    SET "dueAt" = next."dueAt", "intervalDays" = next."intervalDays", ease = next.ease,
      "reviewCount" = next."reviewCount", "missCount" = next."missCount",
      "rightInARow" = next."rightInARow", "lastReviewedAt" = next."lastReviewedAt"
    FROM jsonb_to_recordset(${JSON.stringify(cards)}::jsonb) AS next(
      id text, "dueAt" timestamp(3), "intervalDays" int, ease float8, "reviewCount" int,
      "missCount" int, "rightInARow" int, "lastReviewedAt" timestamp(3))
    WHERE card.id = next.id`;
}

runsRouter.post("/", async (req, res) => {
  const userId = req.userId!;
  const { mode, finished, seconds, coins, day } = req.body;
  const answers = readAnswers(req.body.answers);
  const clientRunId = cleanText(req.body.clientRunId, 100);
  const now = new Date();
  // A run may arrive days after it was played, but never before.
  const playedMs = Date.parse(req.body.playedAt);
  const oldest = now.getTime() - 366 * 86_400_000;
  const playedAt = Number.isNaN(playedMs)
    ? now
    : new Date(Math.max(oldest, Math.min(now.getTime(), playedMs)));
  const latestDay = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);

  if (
    !MODES.includes(mode) ||
    answers === null ||
    clientRunId === null ||
    typeof finished !== "boolean" ||
    !isCount(seconds) ||
    !isCount(coins) ||
    !isDay(day) ||
    day > latestDay
  ) {
    return res.status(400).json({ error: "This run can't be read" });
  }

  const key = `${userId}:${clientRunId}`;
  const [lecture, exam] = await Promise.all([
    typeof req.body.lectureId === "string"
      ? prisma.lecture.findFirst({ where: { id: req.body.lectureId, course: { userId } } })
      : null,
    typeof req.body.examId === "string"
      ? prisma.exam.findFirst({ where: { id: req.body.examId, userId } })
      : null,
  ]);

  const run = await prisma.$transaction(async (tx) => {
    // One run at a time per person, so counts and coins always add up.
    const [user] = await tx.$queryRaw<{ dailyGoal: number }[]>`
      SELECT "dailyGoal" FROM "User" WHERE id = ${userId} FOR UPDATE`;
    if (user === undefined) throw new Error("A run arrived for an account that is gone");
    const already = await tx.run.findUnique({ where: { clientRunId: key } });
    if (already !== null) return already;

    const cards = await tx.flashcard.findMany({
      where: {
        id: { in: answers.map((a) => a.cardId) },
        lecture: { course: { userId } },
      },
      omit: { question: true, answer: true },
    });
    // Cards deleted since, or never theirs, don't count.
    const known = new Set(cards.map((c) => c.id));
    const counted = answers.filter((a) => known.has(a.cardId));

    await saveSchedules(
      tx,
      cards.map((card) => {
        const { correct } = counted.find((a) => a.cardId === card.id)!;
        if (card.lastReviewedAt === null || card.lastReviewedAt <= playedAt) {
          return { ...card, ...afterRun(card, correct, playedAt), lastReviewedAt: playedAt };
        }
        // An older run arriving late: the card's newer schedule stands.
        return {
          ...card,
          reviewCount: card.reviewCount + 1,
          missCount: card.missCount + (correct ? 0 : 1),
        };
      }),
    );

    const correct = counted.filter((a) => a.correct).length;
    const before = await tx.studyDay.findUnique({
      where: { userId_day: { userId, day } },
    });
    const answered = (before?.answered ?? 0) + counted.length;
    const metNow =
      counted.length > 0 && !(before?.goalMet ?? false) && answered >= user.dailyGoal;
    const studied = { answered, correct: (before?.correct ?? 0) + correct };
    if (counted.length > 0) {
      await tx.studyDay.upsert({
        where: { userId_day: { userId, day } },
        create: { userId, day, ...studied, goalMet: metNow },
        update: { ...studied, ...(metNow && { goalMet: true }) },
      });
    }

    const earned = {
      answerCoins: answerCoins(counted),
      trackCoins: trackCoins(coins, counted),
      bonusCoins: finishCoins(finished, counted) + (metNow ? GOAL_BONUS : 0),
    };
    const created = await tx.run.create({
      data: {
        clientRunId: key,
        userId,
        mode,
        lectureId: lecture?.id ?? null,
        examId: exam?.id ?? null,
        correctAnswers: correct,
        totalQuestions: counted.length,
        finished,
        seconds,
        ...earned,
        playedAt,
      },
    });
    await tx.user.update({
      where: { id: userId },
      data: {
        coins: { increment: earned.answerCoins + earned.trackCoins + earned.bonusCoins },
      },
      select: { id: true },
    });
    return created;
  });

  res.status(201).json({ run, home: await readHome(userId, day, now) });
});

/** A lecture's past runs, newest first, with those from older app versions. */
runsRouter.get("/", async (req, res) => {
  const userId = req.userId!;
  const { lectureId } = req.query;
  if (typeof lectureId !== "string") {
    return res.status(400).json({ error: "A lecture is required" });
  }
  const pick = { id: true, playedAt: true, correctAnswers: true, totalQuestions: true } as const;
  const [runs, sessions] = await Promise.all([
    prisma.run.findMany({ where: { userId, lectureId }, select: { ...pick, finished: true } }),
    prisma.gameSession.findMany({ where: { userId, lectureId }, select: pick }),
  ]);
  res.json(
    [...runs, ...sessions.map((s) => ({ ...s, finished: null }))].sort(
      (a, b) => b.playedAt.getTime() - a.playedAt.getTime(),
    ),
  );
});
