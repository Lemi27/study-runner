import request from "supertest";
import { createApp } from "../src/app.js";

export const app = createApp();
let counter = 0;

export async function newUser() {
  const email = `user${process.pid}-${Date.now()}-${counter++}@example.com`;
  const password = "correct horse";
  await request(app).post("/auth/register").send({ email, password }).expect(201);
  const { body } = await request(app)
    .post("/auth/login")
    .send({ email, password })
    .expect(200);
  const auth = { Authorization: `Bearer ${body.token}` };
  return {
    email,
    password,
    get: (path: string) => request(app).get(path).set(auth),
    post: (path: string, data: object = {}) =>
      request(app).post(path).set(auth).send(data),
    put: (path: string, data: object = {}) =>
      request(app).put(path).set(auth).send(data),
    patch: (path: string, data: object = {}) =>
      request(app).patch(path).set(auth).send(data),
    delete: (path: string) => request(app).delete(path).set(auth),
  };
}
export type TestUser = Awaited<ReturnType<typeof newUser>>;

export async function newLecture(user: TestUser, cardCount = 0) {
  const course = (await user.post("/courses", { name: "Biology" }).expect(201)).body;
  const lecture = (
    await user.post(`/courses/${course.id}/lectures`, { name: "Cells" }).expect(201)
  ).body;
  const base = `/courses/${course.id}/lectures/${lecture.id}`;
  const cards = [];
  for (let i = 0; i < cardCount; i++) {
    cards.push(
      (
        await user
          .post(`${base}/flashcards`, { question: `Q${i}`, answer: `A${i}` })
          .expect(201)
      ).body,
    );
  }
  return { course, lecture, base, cards };
}
