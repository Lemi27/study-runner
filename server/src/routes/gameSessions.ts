import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { cleanText } from "../lib/text.js";
import { requireAuth } from "../middleware/auth.js";

export const gameSessionsRouter = Router();

gameSessionsRouter.use(requireAuth);

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < 100_000;
}

gameSessionsRouter.post("/", async (req, res) => {
  const { correctAnswers, totalQuestions } = req.body;
  if (
    !isCount(correctAnswers) ||
    !isCount(totalQuestions) ||
    correctAnswers > totalQuestions
  ) {
    return res
      .status(400)
      .json({ error: "Invalid or missing correctAnswers or totalQuestions" });
  }
  const lectureId = cleanText(req.body.lectureId, 100);
  const clientRunId = cleanText(req.body.clientRunId, 100);

  const lecture =
    lectureId === null
      ? null
      : await prisma.lecture.findFirst({
          where: { id: lectureId, course: { userId: req.userId! } },
        });
  if (lecture === null) {
    return res.status(404).json({ error: "No lecture with this id exists" });
  }

  const data = {
    userId: req.userId!,
    lectureId: lecture.id,
    correctAnswers,
    totalQuestions,
    playedAt: new Date(),
  };

  if (clientRunId === null) {
    return res.status(201).json(await prisma.gameSession.create({ data }));
  }

  // The client keeps a finished run on the device and resends it until the
  // server confirms it, so the same run may arrive twice.
  const key = `${req.userId}:${clientRunId}`;
  await prisma.gameSession.createMany({
    data: [{ ...data, clientRunId: key }],
    skipDuplicates: true,
  });
  const session = await prisma.gameSession.findUnique({
    where: { clientRunId: key },
  });
  res.status(201).json(session);
});

gameSessionsRouter.get("/", async (req, res) => {
  const { lectureId } = req.query;
  res.status(200).json(
    await prisma.gameSession.findMany({
      where: {
        userId: req.userId!,
        ...(typeof lectureId === "string" && { lectureId }),
      },
    }),
  );
});

gameSessionsRouter.get("/:id", async (req, res) => {
  const session = await prisma.gameSession.findFirst({
    where: { id: req.params.id, userId: req.userId! },
  });
  if (session === null) {
    return res
      .status(404)
      .json({ error: "No game session with this id exists" });
  }
  res.status(200).json(session);
});
