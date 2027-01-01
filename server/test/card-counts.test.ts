import { expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { countCards, countExamCards } from "../src/study/cardCounts.js";
import { isDue, isWeak } from "../src/study/schedule.js";
import { newLecture, newUser } from "./helpers.js";

it("the database counts cards by the same rules as the code", async () => {
  const now = new Date();
  const ana = await newUser();
  const { course, lecture } = await newLecture(ana);
  // Every mix of the numbers the rules look at, including "due this moment".
  const dates = [null, new Date(now.getTime() - 1), now, new Date(now.getTime() + 1)];
  const data = dates.flatMap((dueAt) =>
    [0, 1, 3].flatMap((missCount) =>
      [0, 1, 2, 5].map((rightInARow) => ({
        question: "q", answer: "a", lectureId: lecture.id, dueAt, missCount, rightInARow,
        reviewCount: dueAt === null ? 0 : missCount + rightInARow,
      })),
    ),
  );
  await prisma.flashcard.createMany({ data });
  // Somebody else's cards never count.
  const ben = await newUser();
  await newLecture(ben, 2);

  const { id: userId } = await prisma.user.findUniqueOrThrow({ where: { email: ana.email } });
  const weak = data.filter(isWeak).length;
  expect(await countCards(userId, now)).toEqual({
    total: data.length,
    new: data.filter((c) => c.dueAt === null).length,
    due: data.filter((c) => isDue(c, now)).length,
    weak,
  });

  const exam = { name: "Midterm", date: "2999-05-01", courseId: course.id, lectureIds: [lecture.id] };
  const { body } = await ana.post("/exams", exam).expect(201);
  const unseen = data.filter((c) => c.reviewCount === 0).length;
  expect(await countExamCards(userId)).toEqual(
    new Map([[body.id, { total: data.length, unseen, weak, solid: data.length - unseen - weak }]]),
  );
});
