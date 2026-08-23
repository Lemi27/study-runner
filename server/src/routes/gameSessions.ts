import { Router } from "express";
import { prisma } from "../lib/prisma.js";

export const gameSessionsRouter = Router();

gameSessionsRouter.post("/", async (req, res) => {
  const user = await prisma.user.findUnique({
    where: {
      id: req.body.userId,
    },
  });
  if (user === null) {
    return res.status(404).json({ error: "No user with this id exists" });
  }

  const lecture = await prisma.lecture.findUnique({
    where: {
      id: req.body.lectureId,
    },
  });
  if (lecture === null) {
    return res.status(404).json({ error: "No lecture with this id exists" });
  }

  if (
    req.body.correctAnswers !== undefined &&
    req.body.correctAnswers !== null &&
    typeof req.body.correctAnswers === "number" &&
    req.body.correctAnswers >= 0 &&
    req.body.totalQuestions !== undefined &&
    req.body.totalQuestions !== null &&
    typeof req.body.totalQuestions === "number" &&
    req.body.totalQuestions >= 0 &&
    req.body.correctAnswers <= req.body.totalQuestions
  ) {
    const gameSession = await prisma.gameSession.create({
      data: {
        userId: user.id,
        lectureId: lecture.id,
        correctAnswers: req.body.correctAnswers,
        totalQuestions: req.body.totalQuestions,
        playedAt: new Date(),
      },
    });
    return res.status(201).json(gameSession);
  }
  res
    .status(400)
    .json({ error: "Invalid or missing correctAnswers or totalQuestions" });
});

gameSessionsRouter.get("/", async (req, res) => {
  if (typeof req.query.lectureId === "string") {
    const gameSessionsByLec = await prisma.gameSession.findMany({
      where: {
        lectureId: req.query.lectureId,
      },
    });
    return res.status(200).json(gameSessionsByLec);
  }

  const allGameSessions = await prisma.gameSession.findMany();
  return res.status(200).json(allGameSessions);
});

gameSessionsRouter.get("/:id", async (req, res) => {
  const gameSession = await prisma.gameSession.findUnique({
    where: {
      id: req.params.id,
    },
  });

  if (gameSession === null) {
    return res
      .status(404)
      .json({ error: "No game session with this id exists" });
  }

  res.status(200).json(gameSession);
});
