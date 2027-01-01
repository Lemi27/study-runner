import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { findOwnedCourse, findOwnedLecture } from "../lib/owned.js";
import { cleanText } from "../lib/text.js";
import { flashcardsRouter } from "./flashcards.js";

export const lecturesRouter = Router({ mergeParams: true });

type CourseParams = { courseId: string };
type LectureParams = { courseId: string; id: string };

const NO_COURSE = { error: "No course with this id exists" };
const NO_LECTURE = { error: "No lecture with this id exists in this course" };

lecturesRouter.use("/:lectureId/flashcards", flashcardsRouter);

lecturesRouter.get<CourseParams>("/", async (req, res) => {
  const course = await findOwnedCourse(req.params.courseId, req.userId);
  if (course === null) return res.status(404).json(NO_COURSE);
  // Counted apart: Prisma's own _count adds up every lecture in the database.
  const [lectures, counts] = await Promise.all([
    prisma.lecture.findMany({ where: { courseId: course.id }, orderBy: { id: "asc" } }),
    prisma.flashcard.groupBy({
      by: "lectureId",
      where: { lecture: { courseId: course.id } },
      _count: true,
    }),
  ]);
  const cardsIn = new Map(counts.map((c) => [c.lectureId, c._count]));
  res.json(
    lectures.map((lecture) => ({ ...lecture, flashcardCount: cardsIn.get(lecture.id) ?? 0 })),
  );
});

lecturesRouter.post<CourseParams>("/", async (req, res) => {
  const course = await findOwnedCourse(req.params.courseId, req.userId);
  if (course === null) return res.status(404).json(NO_COURSE);

  const name = cleanText(req.body.name, 200);
  if (name === null && req.body.name !== undefined) {
    return res.status(400).json({ error: "Invalid lecture name" });
  }
  const lecture = await prisma.lecture.create({
    data: { name, courseId: course.id },
  });
  res.status(201).json(lecture);
});

lecturesRouter.get<LectureParams>("/:id", async (req, res) => {
  const { courseId, id } = req.params;
  const lecture = await findOwnedLecture(courseId, id, req.userId);
  if (lecture === null) return res.status(404).json(NO_LECTURE);
  res.status(200).json(lecture);
});

lecturesRouter.patch<LectureParams>("/:id", async (req, res) => {
  const { courseId, id } = req.params;
  const lecture = await findOwnedLecture(courseId, id, req.userId);
  if (lecture === null) return res.status(404).json(NO_LECTURE);

  const name = cleanText(req.body.name, 200);
  if (name === null) {
    return res.status(400).json({ error: "Lecture name is required" });
  }
  res
    .status(200)
    .json(
      await prisma.lecture.update({ where: { id: lecture.id }, data: { name } }),
    );
});

lecturesRouter.delete<LectureParams>("/:id", async (req, res) => {
  const { courseId, id } = req.params;
  const lecture = await findOwnedLecture(courseId, id, req.userId);
  if (lecture === null) return res.status(404).json(NO_LECTURE);
  await prisma.lecture.delete({ where: { id: lecture.id } });
  res.status(204).send();
});
