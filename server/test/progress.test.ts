import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { afterRun } from "../src/study/schedule.js";
import { newLecture, newUser, type TestUser } from "./helpers.js";

const today = new Date().toISOString().slice(0, 10);
let runs = 0;
let ana: TestUser;
beforeEach(async () => {
  ana = await newUser();
});

function run(cards: { id: string }[], change: object = {}) {
  return {
    clientRunId: `run-${runs++}`,
    mode: "daily",
    finished: true,
    seconds: 150,
    coins: 40,
    day: today,
    playedAt: new Date().toISOString(),
    answers: cards.map((c) => ({ cardId: c.id, correct: true })),
    ...change,
  };
}
const home = async (user = ana) => (await user.get(`/me?day=${today}`).expect(200)).body;

describe("runs", () => {
  it("save answers, reach the goal, start a streak and pay out", async () => {
    const { cards } = await newLecture(ana, 12);
    expect(await home()).toMatchObject({ coins: 0, streak: { count: 0 }, cards: { new: 12, due: 0 } });
    const { body } = await ana.post("/runs", run(cards)).expect(201);
    expect(body.run).toMatchObject({ answerCoins: 240, trackCoins: 40, bonusCoins: 80 });
    expect(body.home).toMatchObject({
      coins: 360,
      today: { answered: 12, goalMet: true },
      streak: { count: 1 },
      cards: { new: 0, weak: 0 },
    });
  });

  it("count once however often they are sent", async () => {
    const { cards } = await newLecture(ana, 12);
    const same = run(cards);
    await Promise.all(Array.from({ length: 6 }, () => ana.post("/runs", same).expect(201)));
    expect(await home()).toMatchObject({ coins: 360, today: { answered: 12 } });
    const card = await prisma.flashcard.findUniqueOrThrow({ where: { id: cards[0].id } });
    expect(card.reviewCount).toBe(1);
  });

  it("add up when different runs arrive at the same moment", async () => {
    const { cards } = await newLecture(ana, 4);
    await Promise.all(Array.from({ length: 5 }, () => ana.post("/runs", run(cards)).expect(201)));
    expect((await home()).today.answered).toBe(20);
  });

  it("judge a card by its first answer, and bring misses into the next run", async () => {
    const { cards } = await newLecture(ana, 12);
    const answers = cards.map((c, i) => ({ cardId: c.id, correct: i !== 0 }));
    answers.push({ cardId: cards[0].id, correct: true });
    await ana.post("/runs", run([], { answers })).expect(201);
    expect((await home()).cards.weak).toBe(1);
    const next = (await ana.get("/runs/next?mode=daily").expect(200)).body;
    expect(next.cards.map((c: { id: string }) => c.id)).toContain(cards[0].id);
  });

  it("give every card its own new schedule", async () => {
    const { cards } = await newLecture(ana, 4);
    const now = new Date();
    const past = new Date(now.getTime() - 86_400_000);
    const known = { dueAt: past, intervalDays: 4, ease: 2.5, reviewCount: 3, missCount: 1, rightInARow: 2, lastReviewedAt: past };
    await prisma.flashcard.updateMany({ where: { id: { in: [cards[0].id, cards[1].id] } }, data: known });
    const answers = [0, 1, 2].map((i) => ({ cardId: cards[i].id, correct: i !== 1 }));
    await ana.post("/runs", run([], { answers, playedAt: now.toISOString() })).expect(201);

    const fresh = { dueAt: null, intervalDays: 0, ease: 2.3, reviewCount: 0, missCount: 0, rightInARow: 0 };
    const [a, b, c, d] = await prisma.flashcard.findMany({ where: { lectureId: cards[0].lectureId }, orderBy: { id: "asc" } });
    expect(a).toMatchObject({ ...afterRun(known, true, now), lastReviewedAt: now, question: "Q0", answer: "A0" });
    expect(b).toMatchObject({ ...afterRun(known, false, now), lastReviewedAt: now, question: "Q1" });
    expect(c).toMatchObject({ ...afterRun(fresh, true, now), lastReviewedAt: now });
    expect(d).toMatchObject({ ...fresh, lastReviewedAt: null });
  });

  it("don't let an older run that arrives late undo newer progress", async () => {
    const { cards } = await newLecture(ana, 2);
    await ana.post("/runs", run(cards)).expect(201);
    const before = await prisma.flashcard.findUniqueOrThrow({ where: { id: cards[0].id } });
    const old = new Date(Date.now() - 5 * 86_400_000);
    await ana
      .post("/runs", run([], { day: old.toISOString().slice(0, 10), playedAt: old.toISOString(), answers: [{ cardId: cards[0].id, correct: false }] }))
      .expect(201);
    const after = await prisma.flashcard.findUniqueOrThrow({ where: { id: cards[0].id } });
    expect(after).toMatchObject({ dueAt: before.dueAt, rightInARow: 1, lastReviewedAt: before.lastReviewedAt, missCount: 1 });
    await ana.post("/runs", run(cards, { playedAt: "-000001-01-01T00:00:00Z" })).expect(201);
  });

  it("count today when the goal is lowered, without paying the bonus again", async () => {
    const { cards } = await newLecture(ana, 12);
    await ana.patch("/me", { dailyGoal: 20 }).expect(200);
    await ana.post("/runs", run(cards)).expect(201);
    expect((await home()).today.goalMet).toBe(false);
    await ana.patch("/me", { dailyGoal: 10, day: today }).expect(200);
    const now = await home();
    expect(now).toMatchObject({ today: { goalMet: true }, streak: { count: 1 } });
    for (let i = 0; i < 3; i++) await ana.post("/runs", run([], { finished: false })).expect(201);
    expect((await home()).coins).toBe(now.coins);
  });

  it("ignore other people's cards and refuse nonsense", async () => {
    const ben = await newUser();
    const theirs = await newLecture(ben, 3);
    const { body } = await ana.post("/runs", run(theirs.cards)).expect(201);
    expect(body.run).toMatchObject({ totalQuestions: 0, answerCoins: 0, trackCoins: 0, bonusCoins: 0 });
    const card = await prisma.flashcard.findUniqueOrThrow({ where: { id: theirs.cards[0].id } });
    expect(card.reviewCount).toBe(0);
    for (const bad of [{ day: "2999-01-01" }, { day: "x" }, { answers: "x" }, { answers: [{}] }, { mode: "x" }, { coins: -1 }, { finished: 1 }]) {
      await ana.post("/runs", run([], bad)).expect(400);
    }
  });

  it("choose from one lecture, offer wrong answers from nearby, keep history", async () => {
    const { lecture, base, cards } = await newLecture(ana, 3);
    await newLecture(ana, 5);
    const next = (await ana.get(`/runs/next?mode=lecture&id=${lecture.id}`).expect(200)).body;
    expect(next.cards).toHaveLength(3);
    expect(next.pool).toHaveLength(8);
    expect(next.pool.slice(0, 3).every((c: { lectureId: string }) => c.lectureId === lecture.id)).toBe(true);
    await ana.post("/game-sessions", { lectureId: lecture.id, correctAnswers: 1, totalQuestions: 2 });
    await ana.post("/runs", run(cards, { mode: "lecture", lectureId: lecture.id })).expect(201);
    expect((await ana.get(`/runs?lectureId=${lecture.id}`)).body).toHaveLength(2);
    await ana.delete(base).expect(204);
    const ben = await newUser();
    await ben.get(`/runs/next?mode=lecture&id=${lecture.id}`).expect(404);
  });
});

describe("shop", () => {
  it("sells once, never on credit, and only lets you use what you own", async () => {
    await ana.post("/me/unlocks", { itemId: "stub" }).expect(400);
    await ana.patch("/me", { character: "stub" }).expect(400);
    await prisma.user.update({ where: { email: ana.email }, data: { coins: 1100 } });
    // Affordable one by one, but not together
    const results = await Promise.all(["stub", "glo", "stub", "glo"].map((itemId) => ana.post("/me/unlocks", { itemId })));
    expect(results.map((r) => r.status)).toContain(400);
    const after = await home();
    const owned = after.shop.filter((i: { owned: boolean; price: number }) => i.owned && i.price > 0);
    expect(owned).toHaveLength(1);
    expect(after.coins).toBe(1100 - owned[0].price);
    expect(after.character).toBe(owned[0].id);
    await ana.patch("/me", { character: "rubi", dailyGoal: 20 }).expect(200);
    await ana.patch("/me", { character: "desk" }).expect(400);
    await ana.patch("/me", { dailyGoal: 0 }).expect(400);
  });
});

describe("exams", () => {
  it("cover chosen lectures and feed exam runs", async () => {
    const a = await newLecture(ana, 4);
    const other = await newLecture(ana, 4);
    const exam = { name: "Midterm", date: "2999-05-01", courseId: a.course.id, lectureIds: [a.lecture.id] };
    await ana.post("/exams", { ...exam, lectureIds: [] }).expect(400);
    await ana.post("/exams", { ...exam, lectureIds: [other.lecture.id] }).expect(400);
    await ana.post("/exams", { ...exam, date: "soon" }).expect(400);
    const { body } = await ana.post("/exams", exam).expect(201);
    const next = (await ana.get(`/runs/next?mode=exam&id=${body.id}`).expect(200)).body;
    expect(next.title).toBe("Midterm");
    expect(new Set(next.cards.map((c: { lectureId: string }) => c.lectureId))).toEqual(new Set([a.lecture.id]));
    const [listed] = (await ana.get("/exams").expect(200)).body;
    expect(listed.cards).toEqual({ total: 4, unseen: 4, weak: 0, solid: 0 });
    expect((await home()).exams[0]).toMatchObject({ name: "Midterm", course: "Biology" });

    const ben = await newUser();
    await ben.put(`/exams/${body.id}`, exam).expect(404);
    await ben.delete(`/exams/${body.id}`).expect(404);
    await ben.post("/exams", exam).expect(400);
    await ana.put(`/exams/${body.id}`, { ...exam, name: "Final" }).expect(200);
    await ana.delete(`/courses/${a.course.id}`).expect(204);
    expect((await ana.get("/exams")).body).toEqual([]);
  });
});
