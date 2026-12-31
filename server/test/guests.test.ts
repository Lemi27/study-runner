import { spawnSync } from "node:child_process";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { deleteGuest, deleteOldGuests } from "../src/lib/guestCleanup.js";
import { prisma } from "../src/lib/prisma.js";
import { app, newLecture, newUser } from "./helpers.js";

const DAY = 86_400_000;
const today = new Date().toISOString().slice(0, 10);
let visitors = 0;

const open = (ip = `203.0.113.${++visitors}`) =>
  request(app).post("/auth/guest").set("X-Forwarded-For", ip).send({ day: today });

async function newGuest() {
  const { body } = await open().expect(201);
  const auth = { Authorization: `Bearer ${body.token}` };
  const { userId, guest } = JSON.parse(atob(body.token.split(".")[1]));
  return {
    id: userId as string,
    guest,
    get: (path: string) => request(app).get(path).set(auth),
    post: (path: string, data: object = {}) => request(app).post(path).set(auth).send(data),
  };
}

/** Every row that belongs to one account, by table. */
async function owned(userId: string) {
  const mine = { where: { userId } };
  const [users, courses, lectures, cards, runs, sessions, days, unlocks, exams] = await Promise.all([
    prisma.user.count({ where: { id: userId } }),
    prisma.course.count(mine),
    prisma.lecture.count({ where: { course: { userId } } }),
    prisma.flashcard.count({ where: { lecture: { course: { userId } } } }),
    prisma.run.count(mine),
    prisma.gameSession.count(mine),
    prisma.studyDay.count(mine),
    prisma.unlock.count(mine),
    prisma.exam.count(mine),
  ]);
  return { users, courses, lectures, cards, runs, sessions, days, unlocks, exams };
}

/** Gives any account at least one row in every table. */
async function fill(user: { post: (path: string, data?: object) => request.Test }, userId: string) {
  const { course, lecture, cards } = await newLecture(user as never, 2);
  await prisma.user.update({ where: { id: userId }, data: { coins: 1000 } });
  await user.post("/me/unlocks", { itemId: "stub" }).expect(201);
  await user.post("/exams", { name: "Final", date: today, courseId: course.id, lectureIds: [lecture.id] }).expect(201);
  await user.post("/game-sessions", { lectureId: lecture.id, correctAnswers: 1, totalQuestions: 2 }).expect(201);
  await user
    .post("/runs", {
      clientRunId: "same-id-for-everyone", mode: "lecture", lectureId: lecture.id, finished: true, seconds: 60, coins: 5, day: today,
      playedAt: new Date().toISOString(), answers: cards.map((c) => ({ cardId: c.id, correct: true })),
    })
    .expect(201);
}

describe("a demo guest", () => {
  it("finds something to do in every part of the app", async () => {
    const guest = await newGuest();
    expect(guest.guest).toBe(true);
    const home = (await guest.get(`/me?day=${today}`).expect(200)).body;
    expect(home).toMatchObject({ streak: { count: 7, atRisk: false }, today: { answered: 0, goalMet: false } });
    expect(home.cards.due).toBeGreaterThanOrEqual(8);
    expect(home.cards.weak).toBeGreaterThanOrEqual(4);
    expect(home.cards.new).toBeGreaterThanOrEqual(8);
    expect(home.exams).toHaveLength(1);
    expect(home.week.map((d: { goalMet: boolean }) => d.goalMet)).toEqual([true, true, false, true, true, true, false]);

    const courses = (await guest.get("/courses").expect(200)).body;
    expect(courses.map((c: { name: string }) => c.name)).toEqual(["Intro to Psychology", "Biology 101"]);
    const lectures = (await guest.get(`/courses/${courses[0].id}/lectures`).expect(200)).body;
    expect(lectures).toHaveLength(3);
    expect((await guest.get(`/runs?lectureId=${lectures[0].id}`).expect(200)).body.length).toBeGreaterThan(1);
    expect((await guest.get("/exams").expect(200)).body[0].cards.weak).toBeGreaterThan(0);

    const next = (await guest.get("/runs/next?mode=daily").expect(200)).body;
    expect(next.cards).toHaveLength(12);
    const affordable = home.shop.filter((i: { owned: boolean; price: number }) => !i.owned && i.price <= home.coins);
    expect(affordable.length).toBeGreaterThan(0);
    await guest.post("/me/unlocks", { itemId: affordable[0].id }).expect(201);
  });

  it("is separate from every other guest and stays the same one after a refresh", async () => {
    const [a, b] = [await newGuest(), await newGuest()];
    expect(a.id).not.toBe(b.id);
    const [course] = (await a.get("/courses")).body;
    await b.get(`/courses/${course.id}`).expect(404);
    const { token } = (await a.post("/auth/refresh").expect(200)).body;
    expect(JSON.parse(atob(token.split(".")[1]))).toMatchObject({ userId: a.id, guest: true });
  });

  it("can't be logged in to with a password", async () => {
    const guest = await newGuest();
    const { email } = await prisma.user.findUniqueOrThrow({ where: { id: guest.id } });
    for (const password of ["none-none", "undefined"]) {
      await request(app).post("/auth/login").send({ email, password }).expect(401);
    }
  });

  it("needs a sensible date, and is limited per visitor", async () => {
    await request(app).post("/auth/guest").send({}).expect(400);
    await request(app).post("/auth/guest").send({ day: "2001-01-01" }).expect(400);
    for (let i = 0; i < 5; i++) await open("198.51.100.1").expect(201);
    await open("198.51.100.1").expect(429);
    await open("198.51.100.2").expect(201);
  });
});

describe("cleanup", () => {
  it("deletes guests after seven days with everything they own, and nobody else", async () => {
    const [old, recent, real] = [await newGuest(), await newGuest(), await newUser()];
    const realId = (await prisma.user.findUniqueOrThrow({ where: { email: real.email } })).id;
    await Promise.all([fill(old, old.id), fill(recent, recent.id), fill(real, realId)]);
    const before = { recent: await owned(recent.id), real: await owned(realId), old: await owned(old.id) };
    for (const rows of Object.values(before)) expect(Object.values(rows)).not.toContain(0);

    await prisma.user.update({ where: { id: old.id }, data: { guestSince: new Date(Date.now() - 7 * DAY - 60_000) } });
    await prisma.user.update({ where: { id: recent.id }, data: { guestSince: new Date(Date.now() - 7 * DAY + 60_000) } });
    // A real account stays even if it somehow carries an old demo date.
    await prisma.user.update({ where: { id: realId }, data: { guestSince: new Date(0) } });

    expect(await deleteOldGuests()).toBe(1);
    expect(Object.values(await owned(old.id)).every((n) => n === 0)).toBe(true);
    expect(await owned(recent.id)).toEqual(before.recent);
    expect(await owned(realId)).toEqual(before.real);
    await old.post("/auth/refresh").expect(401);
  });

  it("refuses a real account even when handed its id", async () => {
    const real = await newUser();
    const { id } = await prisma.user.findUniqueOrThrow({ where: { email: real.email } });
    const far = new Date(Date.now() + 1000 * DAY);
    expect(await deleteGuest(id, far)).toBe(false);
    await prisma.user.update({ where: { id }, data: { guestSince: new Date(0) } });
    expect(await deleteGuest(id, far)).toBe(false);
    expect((await owned(id)).users).toBe(1);
    expect(await deleteOldGuests(far)).toBeGreaterThanOrEqual(0);
    expect((await owned(id)).users).toBe(1);
  });

  it("never marks someone who signs up as a guest", async () => {
    const email = `sneaky${Date.now()}@example.com`;
    await request(app).post("/auth/register").send({ email, password: "12345678", isGuest: true, guestSince: new Date(0) }).expect(201);
    expect(await prisma.user.findUniqueOrThrow({ where: { email } })).toMatchObject({ isGuest: false, guestSince: null });
  });
});

describe("the local demo login", () => {
  it("can't be created by signing up", async () => {
    await request(app).post("/auth/register").send({ email: "Demo@Study.Runner", password: "demo-runner" }).expect(400);
  });

  it("isn't created in production or on another machine's database", () => {
    const attempt = (env: object) =>
      spawnSync("npx", ["tsx", "scripts/demo-user.mts"], { env: { ...process.env, ...env }, encoding: "utf8" });
    // Port 1 on this machine: even without the checks, nothing could be reached.
    const local = "postgresql://x:x@127.0.0.1:1/none";
    expect(attempt({ NODE_ENV: "production", DATABASE_URL: local })).toMatchObject({ status: 1, stderr: expect.stringContaining("never runs in production") });
    expect(attempt({ RAILWAY_ENVIRONMENT_NAME: "production", DATABASE_URL: local })).toMatchObject({ status: 1, stderr: expect.stringContaining("never runs in production") });
    expect(attempt({ DATABASE_URL: "postgresql://x:x@db.invalid/none" })).toMatchObject({ status: 1, stderr: expect.stringContaining("only runs on a local database") });
  });
});
