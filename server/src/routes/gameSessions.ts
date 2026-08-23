import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/auth.js";

export const gameSessionsRouter = Router();

gameSessionsRouter.use(requireAuth);

gameSessionsRouter.post("/", async (req, res) => {
  if (
    req.body.correctAnswers === undefined ||
    req.body.correctAnswers === null ||
    typeof req.body.correctAnswers !== "number" ||
    req.body.correctAnswers < 0 ||
    req.body.totalQuestions === undefined ||
    req.body.totalQuestions === null ||
    typeof req.body.totalQuestions !== "number" ||
    req.body.totalQuestions < 0 ||
    req.body.correctAnswers > req.body.totalQuestions
  ) {
    return res
      .status(400)
      .json({ error: "Invalid or missing correctAnswers or totalQuestions" });
  }

  const lecture = await prisma.lecture.findUnique({
    where: {
      id: req.body.lectureId,
    },
    include: { course: true },
  });

  if (lecture === null || lecture.course.userId !== req.userId) {
    return res.status(404).json({ error: "No lecture with this id exists" });
  }

  const gameSession = await prisma.gameSession.create({
    data: {
      userId: req.userId,
      lectureId: lecture.id,
      correctAnswers: req.body.correctAnswers,
      totalQuestions: req.body.totalQuestions,
      playedAt: new Date(),
    },
  });

  res.status(201).json(gameSession);
});

gameSessionsRouter.get("/", async (req, res) => {
  if (req.userId === undefined) {
    return res.status(401).json({ error: "User is unauthorized" });
  }

  if (typeof req.query.lectureId === "string") {
    const gameSessionsByLec = await prisma.gameSession.findMany({
      where: {
        userId: req.userId,
        lectureId: req.query.lectureId,
      },
    });
    return res.status(200).json(gameSessionsByLec);
  }

  const ownGameSessions = await prisma.gameSession.findMany({
    where: { userId: req.userId },
  });
  return res.status(200).json(ownGameSessions);
});

gameSessionsRouter.get("/:id", async (req, res) => {
  const gameSession = await prisma.gameSession.findUnique({
    where: {
      id: req.params.id,
    },
  });

  if (gameSession === null || gameSession.userId !== req.userId) {
    return res
      .status(404)
      .json({ error: "No game session with this id exists" });
  }

  res.status(200).json(gameSession);
});
