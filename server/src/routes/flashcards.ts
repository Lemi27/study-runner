import { Router } from "express";
import { prisma } from "../lib/prisma.js";

export const flashcardsRouter = Router({ mergeParams: true });

flashcardsRouter.get<{ courseId: string; lectureId: string }>(
  "/",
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
        id: req.params.lectureId,
        courseId: req.params.courseId,
      },
    });

    if (lecture === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    const flashcards = await prisma.flashcard.findMany({
      where: {
        lectureId: req.params.lectureId,
      },
    });

    res.status(200).json(flashcards);
  },
);

flashcardsRouter.post<{ courseId: string; lectureId: string }>(
  "/",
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
        id: req.params.lectureId,
        courseId: req.params.courseId,
      },
    });

    if (lecture === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    if (
      req.body.question === undefined ||
      req.body.question === null ||
      typeof req.body.question !== "string" ||
      req.body.question.trim() === ""
    ) {
      return res.status(400).json({ error: "Invalid question" });
    } else if (
      req.body.answer === undefined ||
      req.body.answer === null ||
      typeof req.body.answer !== "string" ||
      req.body.answer.trim() === ""
    ) {
      return res.status(400).json({ error: "Invalid answer" });
    } else {
      const flashcard = await prisma.flashcard.create({
        data: {
          question: req.body.question,
          answer: req.body.answer,
          lectureId: lecture.id,
        },
      });
      res.status(201).json(flashcard);
    }
  },
);

flashcardsRouter.get<{ courseId: string; lectureId: string; id: string }>(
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
        id: req.params.lectureId,
        courseId: req.params.courseId,
      },
    });

    if (lecture === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    const flashcard = await prisma.flashcard.findUnique({
      where: {
        id: req.params.id,
        lectureId: req.params.lectureId,
      },
    });

    if (flashcard === null) {
      return res
        .status(404)
        .json({ error: "No flashcard with this id exists in this lecture" });
    }

    res.status(200).json(flashcard);
  },
);

flashcardsRouter.delete<{ courseId: string; lectureId: string; id: string }>(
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
        id: req.params.lectureId,
        courseId: req.params.courseId,
      },
    });

    if (lecture === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    const flashcard = await prisma.flashcard.findUnique({
      where: {
        id: req.params.id,
        lectureId: req.params.lectureId,
      },
    });

    if (flashcard === null) {
      return res
        .status(404)
        .json({ error: "No flashcard with this id exists in this lecture" });
    }

    await prisma.flashcard.delete({
      where: { id: flashcard.id },
    });
    res.status(204).send();
  },
);

flashcardsRouter.patch<{ courseId: string; lectureId: string; id: string }>(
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
        id: req.params.lectureId,
        courseId: req.params.courseId,
      },
    });

    if (lecture === null) {
      return res
        .status(404)
        .json({ error: "No lecture with this id exists in this course" });
    }

    const flashcard = await prisma.flashcard.findUnique({
      where: {
        id: req.params.id,
        lectureId: req.params.lectureId,
      },
    });

    if (flashcard === null) {
      return res
        .status(404)
        .json({ error: "No flashcard with this id exists in this lecture" });
    }

    let updateQ = false;
    let updateA = false;

    if (
      req.body.question !== undefined &&
      req.body.question !== null &&
      typeof req.body.question === "string" &&
      req.body.question.trim() !== ""
    ) {
      updateQ = true;
    }

    if (
      req.body.answer !== undefined &&
      req.body.answer !== null &&
      typeof req.body.answer === "string" &&
      req.body.answer.trim() !== ""
    ) {
      updateA = true;
    }

    if (updateQ && updateA) {
      return res.status(200).json(
        await prisma.flashcard.update({
          where: { id: flashcard.id },
          data: { question: req.body.question, answer: req.body.answer },
        }),
      );
    } else if (updateQ) {
      return res.status(200).json(
        await prisma.flashcard.update({
          where: { id: flashcard.id },
          data: { question: req.body.question },
        }),
      );
    } else if (updateA) {
      return res.status(200).json(
        await prisma.flashcard.update({
          where: { id: flashcard.id },
          data: { answer: req.body.answer },
        }),
      );
    } else {
      res.status(400).json({
        error: "A valid question or answer is required to update flashcard",
      });
    }
  },
);
