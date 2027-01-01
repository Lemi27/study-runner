import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { addDays, couldBeToday, isDay, streak } from "../study/days.js";
import { isWeak } from "../study/schedule.js";
import { findItem, ITEMS } from "../study/shop.js";

export const meRouter = Router();
meRouter.use(requireAuth);

const GOALS = [5, 10, 20, 30];

async function ownsItem(userId: string, itemId: string, price: number) {
  if (price === 0) return true;
  const unlock = await prisma.unlock.findUnique({
    where: { userId_itemId: { userId, itemId } },
  });
  return unlock !== null;
}

/** Everything the home screen shows, for the player's own "today". */
export async function readHome(userId: string, today: string, now = new Date()) {
  const [user, days, cards, exams] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, include: { unlocks: true } }),
    prisma.studyDay.findMany({ where: { userId } }),
    prisma.flashcard.findMany({
      where: { lecture: { course: { userId } } },
      select: { dueAt: true, missCount: true, rightInARow: true },
    }),
    prisma.exam.findMany({
      where: { userId, date: { gte: today } },
      orderBy: { date: "asc" },
      take: 3,
      include: { course: { select: { name: true } } },
    }),
  ]);
  if (user === null) return null;

  const byDay = new Map(days.map((d) => [d.day, d]));
  const todayRow = byDay.get(today);
  return {
    coins: user.coins,
    dailyGoal: user.dailyGoal,
    character: user.character,
    world: user.world,
    today: {
      day: today,
      answered: todayRow?.answered ?? 0,
      correct: todayRow?.correct ?? 0,
      goalMet: todayRow?.goalMet ?? false,
    },
    streak: streak(days.filter((d) => d.goalMet).map((d) => d.day), today),
    week: Array.from({ length: 7 }, (_, i) => {
      const day = addDays(today, i - 6);
      return { day, goalMet: byDay.get(day)?.goalMet ?? false };
    }),
    cards: {
      total: cards.length,
      new: cards.filter((c) => c.dueAt === null).length,
      due: cards.filter((c) => c.dueAt !== null && c.dueAt <= now).length,
      weak: cards.filter(isWeak).length,
    },
    exams: exams.map(({ id, name, date, course }) => ({ id, name, date, course: course.name })),
    shop: ITEMS.map((item) => ({
      ...item,
      owned: item.price === 0 || user.unlocks.some((u) => u.itemId === item.id),
    })),
  };
}

meRouter.get("/", async (req, res) => {
  const { day } = req.query;
  if (!isDay(day) || !couldBeToday(day, new Date())) {
    return res.status(400).json({ error: "Your device's date looks wrong" });
  }
  const home = await readHome(req.userId!, day);
  if (home === null) return res.status(401).json({ error: "User is unauthorized" });
  res.json(home);
});

meRouter.patch("/", async (req, res) => {
  const { dailyGoal, character, world, day } = req.body;
  const userId = req.userId!;
  if (dailyGoal !== undefined && !GOALS.includes(dailyGoal)) {
    return res.status(400).json({ error: "Pick one of the listed goals" });
  }
  for (const [kind, id] of [["character", character], ["world", world]] as const) {
    if (id === undefined) continue;
    const item = findItem(id);
    if (item === undefined || item.kind !== kind || !(await ownsItem(userId, item.id, item.price))) {
      return res.status(400).json({ error: `You don't have that ${kind} yet` });
    }
  }
  const user = await prisma.user.update({
    where: { id: userId },
    data: { dailyGoal, character, world },
  });
  if (dailyGoal !== undefined && isDay(day) && couldBeToday(day, new Date())) {
    // A lower goal may already be reached. It counts for the streak, but only
    // reaching the goal by studying pays the bonus.
    await prisma.studyDay.updateMany({
      where: { userId, day, goalMet: false, answered: { gte: dailyGoal } },
      data: { goalMet: true },
    });
  }
  res.json({ dailyGoal: user.dailyGoal, character: user.character, world: user.world });
});

/** Buys an item and puts it to use. */
meRouter.post("/unlocks", async (req, res) => {
  const item = findItem(req.body.itemId);
  const userId = req.userId!;
  if (item === undefined || item.price === 0) {
    return res.status(404).json({ error: "No such item" });
  }
  const outcome = await prisma.$transaction(async (tx) => {
    const added = await tx.unlock.createMany({
      data: [{ userId, itemId: item.id }],
      skipDuplicates: true,
    });
    if (added.count === 0) return "owned";
    // Checked and taken in one statement, so two taps can't overspend.
    const paid = await tx.user.updateMany({
      where: { id: userId, coins: { gte: item.price } },
      data: { coins: { decrement: item.price }, [item.kind]: item.id },
    });
    if (paid.count === 0) throw new NotEnoughCoins();
    return "bought";
  }).catch((err) => {
    if (err instanceof NotEnoughCoins) return "poor";
    throw err;
  });
  if (outcome === "poor") {
    return res.status(400).json({ error: "Not enough coins yet" });
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  res.status(outcome === "bought" ? 201 : 200).json({ coins: user.coins });
});

class NotEnoughCoins extends Error {}
