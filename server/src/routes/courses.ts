import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { findOwnedCourse } from "../lib/owned.js";
import { cleanText } from "../lib/text.js";
import { requireAuth } from "../middleware/auth.js";
import { addDemoCourse } from "../study/demo.js";
import { lecturesRouter } from "./lectures.js";

export const coursesRouter = Router();

const NOT_FOUND = { error: "No course with this id exists" };

coursesRouter.use(requireAuth);
coursesRouter.use("/:courseId/lectures", lecturesRouter);

coursesRouter.get("/", async (req, res) => {
  const userId = req.userId!;
  // Counted apart: Prisma's own _count adds up every course in the database.
  const [courses, counts] = await Promise.all([
    prisma.course.findMany({ where: { userId }, orderBy: { id: "asc" } }),
    prisma.lecture.groupBy({ by: "courseId", where: { course: { userId } }, _count: true }),
  ]);
  const lecturesIn = new Map(counts.map((c) => [c.courseId, c._count]));
  res.json(
    courses.map((course) => ({
      ...course,
      _count: { lectures: lecturesIn.get(course.id) ?? 0 },
    })),
  );
});

coursesRouter.post("/", async (req, res) => {
  const name = cleanText(req.body.name, 200);
  if (name === null) {
    return res.status(400).json({ error: "Course name is required" });
  }
  const course = await prisma.course.create({
    data: { name, userId: req.userId! },
  });
  res.status(201).json(course);
});

coursesRouter.post("/demo", async (req, res) => {
  res.status(201).json(await addDemoCourse(prisma, req.userId!));
});

coursesRouter.get("/:id", async (req, res) => {
  const course = await findOwnedCourse(req.params.id, req.userId);
  if (course === null) return res.status(404).json(NOT_FOUND);
  res.status(200).json(course);
});

coursesRouter.patch("/:id", async (req, res) => {
  const name = cleanText(req.body.name, 200);
  if (name === null) {
    return res.status(400).json({ error: "Course name is required" });
  }
  const course = await findOwnedCourse(req.params.id, req.userId);
  if (course === null) return res.status(404).json(NOT_FOUND);
  res
    .status(200)
    .json(
      await prisma.course.update({ where: { id: course.id }, data: { name } }),
    );
});

coursesRouter.delete("/:id", async (req, res) => {
  const course = await findOwnedCourse(req.params.id, req.userId);
  if (course === null) return res.status(404).json(NOT_FOUND);
  await prisma.course.delete({ where: { id: course.id } });
  res.status(204).send();
});
