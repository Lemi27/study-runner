import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { cleanText } from "../lib/text.js";
import { requireAuth } from "../middleware/auth.js";
import { isDay } from "../study/days.js";
import { isWeak } from "../study/schedule.js";

export const examsRouter = Router();
examsRouter.use(requireAuth);

const NOT_FOUND = { error: "No exam with this id exists" };

async function readExam(body: Record<string, unknown>, userId: string) {
  const name = cleanText(body.name, 200);
  if (name === null) return { error: "Give the exam a name" };
  if (!isDay(body.date)) return { error: "Pick the exam's date" };
  const lectureIds = Array.isArray(body.lectureIds)
    ? [...new Set(body.lectureIds.filter((id): id is string => typeof id === "string"))]
    : [];
  if (lectureIds.length === 0) return { error: "Pick at least one lecture" };
  const courseId = String(body.courseId ?? "");
  const found = await prisma.lecture.count({
    where: { id: { in: lectureIds }, courseId, course: { userId } },
  });
  if (found !== lectureIds.length) {
    return { error: "Those lectures aren't in this course" };
  }
  return { value: { name, date: body.date, courseId }, lectureIds };
}

examsRouter.get("/", async (req, res) => {
  const exams = await prisma.exam.findMany({
    where: { userId: req.userId! },
    orderBy: { date: "asc" },
    include: {
      course: { select: { name: true } },
      lectures: {
        select: {
          lectureId: true,
          lecture: {
            select: {
              flashcards: { select: { reviewCount: true, missCount: true, rightInARow: true } },
            },
          },
        },
      },
    },
  });
  res.json(
    exams.map(({ lectures, course, ...exam }) => {
      const cards = lectures.flatMap((l) => l.lecture.flashcards);
      const unseen = cards.filter((c) => c.reviewCount === 0).length;
      const weak = cards.filter(isWeak).length;
      return {
        id: exam.id,
        name: exam.name,
        date: exam.date,
        courseId: exam.courseId,
        course: course.name,
        lectureIds: lectures.map((l) => l.lectureId),
        cards: { total: cards.length, unseen, weak, solid: cards.length - unseen - weak },
      };
    }),
  );
});

examsRouter.post("/", async (req, res) => {
  const input = await readExam(req.body, req.userId!);
  if ("error" in input) return res.status(400).json({ error: input.error });
  const exam = await prisma.exam.create({
    data: {
      ...input.value,
      userId: req.userId!,
      lectures: { create: input.lectureIds.map((lectureId) => ({ lectureId })) },
    },
  });
  res.status(201).json(exam);
});

examsRouter.put("/:id", async (req, res) => {
  const exam = await prisma.exam.findFirst({ where: { id: req.params.id, userId: req.userId! } });
  if (exam === null) return res.status(404).json(NOT_FOUND);
  const input = await readExam(req.body, req.userId!);
  if ("error" in input) return res.status(400).json({ error: input.error });
  res.json(
    await prisma.exam.update({
      where: { id: exam.id },
      data: {
        ...input.value,
        lectures: {
          deleteMany: {},
          create: input.lectureIds.map((lectureId) => ({ lectureId })),
        },
      },
    }),
  );
});

examsRouter.delete("/:id", async (req, res) => {
  const { count } = await prisma.exam.deleteMany({
    where: { id: req.params.id, userId: req.userId! },
  });
  if (count === 0) return res.status(404).json(NOT_FOUND);
  res.status(204).send();
});
