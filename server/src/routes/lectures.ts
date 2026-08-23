import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { flashcardsRouter } from "./flashcards.js";

export const lecturesRouter = Router({ mergeParams: true });

lecturesRouter.use("/:lectureId/flashcards", flashcardsRouter);

lecturesRouter.get<{ courseId: string }>("/", async (req, res) => {
  const course = await prisma.course.findUnique({
    where: {
      id: req.params.courseId,
    },
  });

  if (course === null) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  if (course.userId !== req.userId) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  const lectures = await prisma.lecture.findMany({
    where: {
      courseId: req.params.courseId,
    },
  });

  res.status(200).json(lectures);
});

lecturesRouter.post<{ courseId: string }>("/", async (req, res) => {
  const course = await prisma.course.findUnique({
    where: {
      id: req.params.courseId,
    },
  });

  if (course === null) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  if (course.userId !== req.userId) {
    return res.status(404).json({ error: "No course with this id exists" });
  }

  if (
    req.body.name === undefined ||
    (!(req.body.name === null) &&
      typeof req.body.name === "string" &&
      !(req.body.name.trim() === ""))
  ) {
    const lecture = await prisma.lecture.create({
      data: {
        name: req.body.name,
        courseId: req.params.courseId,
      },
    });

    return res.status(201).json(lecture);
  }

  res.status(400).json({ error: "Invalid course name" });
});

lecturesRouter.get<{ courseId: string; id: string }>(
  "/:id",
  async (req, res) => {
    const course = await prisma.course.findUnique({
      where: {
        id: req.params.courseId,
      },
    });

    if (course === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    if (course.userId !== req.userId) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    const lecture = await prisma.lecture.findUnique({
      where: {
        id: req.params.id,
        courseId: req.params.courseId,
      },
    });

    if (lecture === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    res.status(200).json(lecture);
  },
);

lecturesRouter.delete<{ courseId: string; id: string }>(
  "/:id",
  async (req, res) => {
    const course = await prisma.course.findUnique({
      where: {
        id: req.params.courseId,
      },
    });

    if (course === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    if (course.userId !== req.userId) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    const lecture = await prisma.lecture.findUnique({
      where: {
        id: req.params.id,
        courseId: req.params.courseId,
      },
    });

    if (lecture === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    await prisma.lecture.delete({
      where: { id: lecture.id },
    });
    res.status(204).send();
  },
);

lecturesRouter.patch<{ courseId: string; id: string }>(
  "/:id",
  async (req, res) => {
    const course = await prisma.course.findUnique({
      where: {
        id: req.params.courseId,
      },
    });

    if (course === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    if (course.userId !== req.userId) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    const lecture = await prisma.lecture.findUnique({
      where: {
        id: req.params.id,
        courseId: req.params.courseId,
      },
    });

    if (lecture === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    if (
      !(req.body.name === undefined) &&
      !(req.body.name === null) &&
      typeof req.body.name === "string" &&
      !(req.body.name.trim() === "")
    ) {
      return res.status(200).json(
        await prisma.lecture.update({
          where: { id: lecture.id },
          data: { name: req.body.name },
        }),
      );
    }

    res.status(400).json({ error: "Lecture name is required" });
  },
);
