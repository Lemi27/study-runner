import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { findOwnedLecture } from "../lib/owned.js";
import { cleanText, MAX_TEXT } from "../lib/text.js";

export const flashcardsRouter = Router({ mergeParams: true });

type ListParams = { courseId: string; lectureId: string };
type CardParams = ListParams & { id: string };

const NO_LECTURE = { error: "No lecture with this id exists in this course" };
const NO_CARD = { error: "No flashcard with this id exists in this lecture" };

function findOwnedCard(params: CardParams, userId: string | undefined) {
  if (userId === undefined) return Promise.resolve(null);
  return prisma.flashcard.findFirst({
    where: {
      id: params.id,
      lectureId: params.lectureId,
      lecture: { courseId: params.courseId, course: { userId } },
    },
  });
}

flashcardsRouter.get<ListParams>("/", async (req, res) => {
  const { courseId, lectureId } = req.params;
  const lecture = await findOwnedLecture(courseId, lectureId, req.userId);
  if (lecture === null) return res.status(404).json(NO_LECTURE);
  res
    .status(200)
    .json(
      await prisma.flashcard.findMany({
        where: { lectureId: lecture.id },
        orderBy: { id: "asc" },
      }),
    );
});

flashcardsRouter.post<ListParams>("/", async (req, res) => {
  const { courseId, lectureId } = req.params;
  const lecture = await findOwnedLecture(courseId, lectureId, req.userId);
  if (lecture === null) return res.status(404).json(NO_LECTURE);

  const question = cleanText(req.body.question);
  if (question === null) {
    return res.status(400).json({ error: "Invalid question" });
  }
  const answer = cleanText(req.body.answer);
  if (answer === null) return res.status(400).json({ error: "Invalid answer" });

  const card = await prisma.flashcard.create({
    data: { question, answer, lectureId: lecture.id },
  });
  res.status(201).json(card);
});

const BULK_LIMIT = 500;

/** Adds many cards, or none if any of them is unusable. */
flashcardsRouter.post<ListParams>("/bulk", async (req, res) => {
  const { courseId, lectureId } = req.params;
  const lecture = await findOwnedLecture(courseId, lectureId, req.userId);
  if (lecture === null) return res.status(404).json(NO_LECTURE);

  const { cards } = req.body;
  if (!Array.isArray(cards) || cards.length === 0) {
    return res.status(400).json({ error: "There are no cards to save" });
  }
  if (cards.length > BULK_LIMIT) {
    return res
      .status(400)
      .json({ error: `Save at most ${BULK_LIMIT} cards at a time` });
  }
  const data = cards.map((card) => ({
    question: cleanText(card?.question),
    answer: cleanText(card?.answer),
  }));
  const bad = data.findIndex((c) => c.question === null || c.answer === null);
  if (bad >= 0) {
    return res.status(400).json({
      error: `Card ${bad + 1} needs a question and an answer, each under 2,000 characters`,
    });
  }
  const { count } = await prisma.flashcard.createMany({
    data: data.map(({ question, answer }) => ({
      question: question!,
      answer: answer!,
      lectureId: lecture.id,
    })),
  });
  res.status(201).json({ count });
});

flashcardsRouter.get<CardParams>("/:id", async (req, res) => {
  const card = await findOwnedCard(req.params, req.userId);
  if (card === null) return res.status(404).json(NO_CARD);
  res.status(200).json(card);
});

flashcardsRouter.patch<CardParams>("/:id", async (req, res) => {
  const card = await findOwnedCard(req.params, req.userId);
  if (card === null) return res.status(404).json(NO_CARD);

  const question = cleanText(req.body.question);
  const answer = cleanText(req.body.answer);
  const tooLong = [req.body.question, req.body.answer].some(
    (text) => typeof text === "string" && text.trim().length > MAX_TEXT,
  );
  if (tooLong) {
    return res
      .status(400)
      .json({ error: "Questions and answers can be at most 2,000 characters" });
  }
  if (question === null && answer === null) {
    return res.status(400).json({
      error: "A valid question or answer is required to update flashcard",
    });
  }
  res.status(200).json(
    await prisma.flashcard.update({
      where: { id: card.id },
      data: {
        ...(question !== null && { question }),
        ...(answer !== null && { answer }),
      },
    }),
  );
});

flashcardsRouter.delete<CardParams>("/:id", async (req, res) => {
  const card = await findOwnedCard(req.params, req.userId);
  if (card === null) return res.status(404).json(NO_CARD);
  await prisma.flashcard.delete({ where: { id: card.id } });
  res.status(204).send();
});
