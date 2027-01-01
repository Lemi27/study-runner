import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { cleanText } from "../lib/text.js";
import { requireAuth } from "../middleware/auth.js";
import { countExamCards } from "../study/cardCounts.js";
import { isDay } from "../study/days.js";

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
  const userId = req.userId!;
  const [exams, counts] = await Promise.all([
    prisma.exam.findMany({
      where: { userId },
      orderBy: { date: "asc" },
      include: {
        course: { select: { name: true } },
        lectures: { select: { lectureId: true } },
      },
    }),
    countExamCards(userId),
  ]);
  res.json(
    exams.map((exam) => ({
      id: exam.id,
      name: exam.name,
      date: exam.date,
      courseId: exam.courseId,
      course: exam.course.name,
      lectureIds: exam.lectures.map((l) => l.lectureId),
      cards: counts.get(exam.id) ?? { total: 0, unseen: 0, weak: 0, solid: 0 },
    })),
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
