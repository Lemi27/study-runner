import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { app, newLecture, newUser, type TestUser } from "./helpers.js";

let ana: TestUser;
let ben: TestUser;
beforeAll(async () => {
  ana = await newUser();
  ben = await newUser();
});

describe("auth", () => {
  it("rejects bad credentials and duplicate emails, ignoring case", async () => {
    const register = (body: object) =>
      request(app).post("/auth/register").send(body);
    await register({}).expect(400);
    await register({ email: "nope", password: "12345678" }).expect(400);
    await register({ email: "a@b.co", password: "short" }).expect(400);
    await register({ email: ana.email.toUpperCase(), password: "12345678" }).expect(409);
  });

  it("logs in regardless of email capitals and never returns the hash", async () => {
    await request(app)
      .post("/auth/login")
      .send({ email: ana.email.toUpperCase(), password: ana.password })
      .expect(200);
    const res = await request(app)
      .post("/auth/register")
      .send({ email: "Fresh@Example.com", password: "12345678" })
      .expect(201);
    expect(res.body.email).toBe("fresh@example.com");
    expect(res.body.password).toBeUndefined();
  });

  it("treats _ and % in an address as ordinary characters", async () => {
    const join = (email: string) => request(app).post("/auth/register").send({ email, password: "12345678" });
    await join("johnXdoe@example.com").expect(201);
    await join("john_doe@example.com").expect(201);
    await request(app).post("/auth/login").send({ email: "john%@example.com", password: "12345678" }).expect(401);
    await request(app).post("/auth/login").send({ email: "JOHN_DOE@example.com", password: "12345678" }).expect(200);
  });

  it("creates one account when sign-up is tapped twice", async () => {
    const tap = () => request(app).post("/auth/register").send({ email: "twice@example.com", password: "12345678" });
    const statuses = (await Promise.all([tap(), tap(), tap()])).map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409]);
  });

  it("requires a valid token and refreshes a good one", async () => {
    await request(app).get("/courses").expect(401);
    await request(app).get("/courses").set("Authorization", "Bearer junk").expect(401);
    const { body } = await ana.post("/auth/refresh").expect(200);
    await request(app)
      .get("/courses")
      .set("Authorization", `Bearer ${body.token}`)
      .expect(200);
  });

  it("limits failed logins per visitor, not for everyone behind the proxy", async () => {
    const attempt = (ip: string) =>
      request(app)
        .post("/auth/login")
        .set("X-Forwarded-For", ip)
        .send({ email: ana.email, password: "wrong password" });
    for (let i = 0; i < 3; i++) await attempt("203.0.113.1").expect(401);
    const blocked = await attempt("203.0.113.1").expect(429);
    expect(blocked.body.error).toMatch(/too many/i);
    await attempt("203.0.113.2").expect(401);
    // A spoofed extra hop doesn't get a fresh allowance.
    await attempt("198.51.100.9, 203.0.113.1").expect(429);
  });
});

describe("requests from the app's own site", () => {
  it("need permission only once in two hours, and only from there", async () => {
    const ask = (origin: string) =>
      request(app).options("/me").set({ Origin: origin, "Access-Control-Request-Method": "GET" }).expect(204);
    const { headers } = await ask("http://localhost:5173");
    expect(headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(headers["access-control-max-age"]).toBe("7200");
    expect((await ask("https://elsewhere.example")).headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("visitor address", () => {
  it("uses X-Real-IP only on Railway, where the edge controls it", async () => {
    const ask = async () =>
      (
        await request(app)
          .get("/health/ip")
          .set("X-Real-IP", "203.0.113.7")
          .set("X-Forwarded-For", "203.0.113.8")
      ).body.ip;
    expect(await ask()).toBe("203.0.113.8");
    process.env.RAILWAY_ENVIRONMENT_NAME = "production";
    try {
      expect(await ask()).toBe("203.0.113.7");
    } finally {
      delete process.env.RAILWAY_ENVIRONMENT_NAME;
    }
  });
});

describe("courses, lectures and flashcards", () => {
  it("supports the full life cycle", async () => {
    const { course, base, cards } = await newLecture(ana, 2);
    await ana.patch(`/courses/${course.id}`, { name: " Chem " }).expect(200);
    expect((await ana.get(`/courses/${course.id}`)).body.name).toBe("Chem");
    await ana.patch(base, { name: "Atoms" }).expect(200);
    expect((await ana.get(base)).body.name).toBe("Atoms");
    const [listed] = (await ana.get(`/courses/${course.id}/lectures`)).body;
    expect(listed.flashcardCount).toBe(2);
    await ana.patch(`${base}/flashcards/${cards[0].id}`, { answer: "new" }).expect(200);
    const card = (await ana.get(`${base}/flashcards/${cards[0].id}`)).body;
    expect(card).toMatchObject({ question: "Q0", answer: "new" });
    await ana.delete(`${base}/flashcards/${cards[1].id}`).expect(204);
    expect((await ana.get(`${base}/flashcards`)).body).toHaveLength(1);
    await ana.delete(`/courses/${course.id}`).expect(204);
    await ana.get(base).expect(404);
  });

  it("counts what each course and lecture holds", async () => {
    const cleo = await newUser();
    const { course, lecture } = await newLecture(cleo, 2);
    await cleo.post(`/courses/${course.id}/lectures`, { name: "Empty" }).expect(201);
    const { body: empty } = await cleo.post("/courses", { name: "Empty" }).expect(201);
    const { body: courses } = await cleo.get("/courses").expect(200);
    expect(courses).toEqual([{ ...course, _count: { lectures: 2 } }, { ...empty, _count: { lectures: 0 } }]);
    const { body: lectures } = await cleo.get(`/courses/${course.id}/lectures`).expect(200);
    expect(lectures).toEqual([{ ...lecture, flashcardCount: 2 }, expect.objectContaining({ name: "Empty", flashcardCount: 0 })]);
  });

  it("sends long lists compressed", async () => {
    const { base } = await newLecture(ana);
    await ana.post(`${base}/flashcards/bulk`, { cards: Array.from({ length: 20 }, (_, i) => ({ question: `q${i}`, answer: "a" })) });
    const list = await ana.get(`${base}/flashcards`).set("Accept-Encoding", "gzip").expect(200);
    expect(list.headers["content-encoding"]).toBe("gzip");
    expect(list.body).toHaveLength(20);
  });

  it("adds a demo course that is ready to run", async () => {
    const { body } = await ana.post("/courses/demo").expect(201);
    const lectures = (await ana.get(`/courses/${body.id}/lectures`)).body;
    expect(lectures).toHaveLength(5);
    const next = await ana.get(`/runs/next?mode=lecture&id=${lectures[0].id}`).expect(200);
    expect(next.body.cards).toHaveLength(10);
    // A real account never gets the demo's set first run.
    const daily = await ana.get("/runs/next?mode=daily&first=1").expect(200);
    expect(daily.body.inOrder).toBeUndefined();
  });

  it("bulk-adds cards in order, all or nothing", async () => {
    const { base } = await newLecture(ana);
    const cards = Array.from({ length: 60 }, (_, i) => ({ question: ` q${i} `, answer: `a${i}` }));
    const bulk = (body: object, user = ana) => user.post(`${base}/flashcards/bulk`, body);
    const bad = await bulk({ cards: [...cards, { question: "q", answer: "" }] }).expect(400);
    expect(bad.body.error).toMatch(/Card 61/);
    await bulk({ cards: [] }).expect(400);
    await bulk({ cards: [null] }).expect(400);
    await bulk({ cards: Array(501).fill(cards[0]) }).expect(400);
    await bulk({ cards }, ben).expect(404);
    expect((await ana.get(`${base}/flashcards`)).body).toHaveLength(0);
    expect((await bulk({ cards }).expect(201)).body.count).toBe(60);
    const saved = (await ana.get(`${base}/flashcards`)).body;
    expect(saved.map((c: { question: string }) => c.question)).toEqual(cards.map((c) => c.question.trim()));
  });

  it("answers 400, not 500, for malformed input", async () => {
    const { base } = await newLecture(ana);
    await ana.post("/courses", { name: 123 }).expect(400);
    await ana.post("/courses").expect(400);
    await ana.post(`${base}/flashcards`, { question: "q", answer: " " }).expect(400);
    await ana.patch(base, { name: null }).expect(400);
    await ana.get("/courses/%00").expect(400);
    const odd = await ana.post(`${base}/flashcards`, { question: "a\u0000b", answer: "c" }).expect(201);
    expect(odd.body.question).toBe("ab");
    await ana.patch(`${base}/flashcards/${odd.body.id}`, { question: "ok", answer: "x".repeat(2001) }).expect(400);
    await request(app)
      .post("/auth/login")
      .set("Content-Type", "application/json")
      .send("{oops")
      .expect(400);
  });

  it("hides everything from other users", async () => {
    const { course, base, cards } = await newLecture(ana, 1);
    const card = `${base}/flashcards/${cards[0].id}`;
    for (const path of [`/courses/${course.id}`, `/courses/${course.id}/lectures`, base, `${base}/flashcards`, card]) {
      await ben.get(path).expect(404);
    }
    for (const path of [`/courses/${course.id}`, base, card]) {
      await ben.patch(path, { name: "x", question: "x" }).expect(404);
      await ben.delete(path).expect(404);
    }
    await ben.post(`${base}/flashcards`, { question: "q", answer: "a" }).expect(404);
    // A lecture can't be reached through somebody's own course either.
    const mine = await newLecture(ben);
    await ben.get(`/courses/${mine.course.id}/lectures/${base.split("/").pop()}`).expect(404);
  });
});

describe("what answers give away", () => {
  it("is never a password hash or anything of another user's", async () => {
    const { course, lecture, base } = await newLecture(ana);
    await ana.patch(`/courses/${course.id}`, { name: "ana-private" }).expect(200);
    await ana.patch(base, { name: "ana-private" }).expect(200);
    await ana.post(`${base}/flashcards/bulk`, {
      cards: [1, 2, 3].map((n) => ({ question: `ana-private ${n}?`, answer: `ana-private ${n}` })),
    }).expect(201);
    const exam = { name: "ana-private", date: "2999-01-01", courseId: course.id, lectureIds: [lecture.id] };
    const { body: made } = await ana.post("/exams", exam).expect(201);
    const day = new Date().toISOString().slice(0, 10);
    const mine = await newLecture(ben, 2);
    // Everything a login can read, including by somebody else's ids.
    const pages = [
      `/me?day=${day}`, "/courses", "/exams", "/runs", "/game-sessions", "/runs/next?mode=daily",
      `/runs?lectureId=${lecture.id}`, `/game-sessions?lectureId=${lecture.id}`,
      `/runs/next?mode=lecture&id=${lecture.id}`, `/runs/next?mode=exam&id=${made.id}`,
      `/courses/${course.id}`, `/courses/${course.id}/lectures`, base, `${base}/flashcards`,
      mine.base, `${mine.base}/flashcards`,
    ];
    for (const page of pages) {
      const own = JSON.stringify((await ana.get(page)).body);
      const other = JSON.stringify((await ben.get(page)).body);
      for (const text of [own, other]) expect(text, page).not.toMatch(/password|\$2[aby]\$/i);
      expect(other, page).not.toContain("ana-private");
      expect(other, page).not.toContain(ana.email);
    }
    // Nor can they be changed, or used in an exam of one's own.
    await ben.put(`/exams/${made.id}`, exam).expect(404);
    await ben.delete(`/exams/${made.id}`).expect(404);
    await ben.post("/exams", exam).expect(400);
    await ben.post(`${base}/flashcards/bulk`, { cards: [{ question: "q", answer: "a" }] }).expect(404);
    await ben.post("/auth/refresh").expect(200).then(({ body }) => expect(Object.keys(body)).toEqual(["token"]));
  });
});

describe("game sessions", () => {
  it("saves a resent run only once", async () => {
    const { lecture } = await newLecture(ana);
    const run = { lectureId: lecture.id, correctAnswers: 3, totalQuestions: 4, clientRunId: "run-1" };
    // Sent many times at the same moment, then once more later.
    const [first, ...twins] = await Promise.all(
      Array.from({ length: 8 }, () => ana.post("/game-sessions", run).expect(201)),
    );
    for (const twin of twins) expect(twin.body.id).toBe(first.body.id);
    const second = await ana.post("/game-sessions", run).expect(201);
    expect(second.body.id).toBe(first.body.id);
    const list = await ana.get(`/game-sessions?lectureId=${lecture.id}`).expect(200);
    expect(list.body).toHaveLength(1);
    await ben.get(`/game-sessions/${first.body.id}`).expect(404);
  });

  it("rejects impossible scores and other users' lectures", async () => {
    const { lecture } = await newLecture(ana);
    const run = { lectureId: lecture.id, correctAnswers: 1, totalQuestions: 1 };
    await ana.post("/game-sessions", { ...run, correctAnswers: 2 }).expect(400);
    await ana.post("/game-sessions", { ...run, correctAnswers: -1 }).expect(400);
    await ana.post("/game-sessions", { ...run, lectureId: undefined }).expect(404);
    await ben.post("/game-sessions", run).expect(404);
  });
});
