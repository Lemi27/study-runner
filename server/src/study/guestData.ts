import { randomBytes } from "node:crypto";
import type { Prisma } from "../generated/prisma/client.js";
import { addDays } from "./days.js";
import { DEMO, type Pair } from "./demo.js";

// What a demo visitor finds: two weeks into a semester, a week-long streak,
// some cards due and shaky, an exam coming, and coins to spend.

const DAY = 86_400_000;
const COINS = 620; // unlocks Stub now, and Glo after another good run or two

type Standing = "solid" | "due" | "shaky" | "new";
type GuestLecture = { name: string; cards: Pair[]; standing: (i: number) => Standing };

const [memory, cells] = DEMO.lectures;

const COURSES: { name: string; lectures: GuestLecture[] }[] = [
  {
    name: "Intro to Psychology",
    lectures: [
      {
        ...memory!,
        standing: (i) => (i % 5 === 1 ? "shaky" : i % 4 === 2 ? "due" : "solid"),
      },
      {
        name: "Learning and conditioning",
        cards: [
          ["Who conditioned dogs to salivate at a signal?", "Ivan Pavlov"],
          ["What is learning by linking two stimuli called?", "Classical conditioning"],
          ["What is learning from rewards and punishments called?", "Operant conditioning"],
          ["Who studied rats and pigeons in a lever-pressing box?", "B. F. Skinner"],
          ["What is a learned response fading without its trigger called?", "Extinction"],
          ["What is rewarding steps closer and closer to a goal called?", "Shaping"],
          ["Whose Bobo doll study showed that children copy adults?", "Albert Bandura"],
          ["What does negative reinforcement do?", "Removes something unpleasant to encourage a behaviour"],
          ["What is a faded response suddenly returning called?", "Spontaneous recovery"],
          ["Which reward schedule makes slot machines so gripping?", "Variable ratio"],
        ],
        standing: (i) => (i % 4 === 3 ? "shaky" : i % 3 === 0 ? "due" : "solid"),
      },
      {
        name: "The brain",
        cards: [
          ["Which lobe handles most visual information?", "Occipital lobe"],
          ["Which lobe is key to planning and self-control?", "Frontal lobe"],
          ["Which small structure is central to processing fear?", "Amygdala"],
          ["Which structure coordinates balance and fine movement?", "Cerebellum"],
          ["What joins the two halves of the brain?", "Corpus callosum"],
          ["What is the gap between two neurons called?", "Synapse"],
          ["Which part of a neuron receives most signals?", "Dendrites"],
          ["Which fatty layer speeds up nerve signals?", "Myelin sheath"],
        ],
        standing: () => "new",
      },
    ],
  },
  {
    name: "Biology 101",
    lectures: [
      {
        ...cells!,
        standing: (i) => (i % 6 === 3 ? "shaky" : i % 5 === 4 ? "due" : "solid"),
      },
      {
        name: "DNA and genetics",
        cards: [
          ["Which base pairs with adenine in DNA?", "Thymine"],
          ["Which base pairs with cytosine?", "Guanine"],
          ["Which base does RNA use in place of thymine?", "Uracil"],
          ["What is copying DNA into messenger RNA called?", "Transcription"],
          ["What is building a protein from messenger RNA called?", "Translation"],
          ["What are different versions of the same gene called?", "Alleles"],
          ["What is an organism's set of genes called?", "Genotype"],
          ["What are an organism's visible traits called?", "Phenotype"],
          ["Who worked out inheritance by breeding pea plants?", "Gregor Mendel"],
          ["Which enzyme unwinds the DNA double helix?", "Helicase"],
        ],
        standing: (i) => (i >= 6 ? "new" : i % 3 === 1 ? "shaky" : i % 3 === 2 ? "due" : "solid"),
      },
    ],
  },
];

/** Past days, newest first. The missed fourth day shows a forgiven gap. */
const HISTORY: { ago: number; mode: "daily" | "lecture" | "exam"; lecture?: number; correct: number; total: number; finished: boolean }[] = [
  { ago: 1, mode: "daily", correct: 11, total: 13, finished: true },
  { ago: 1, mode: "lecture", lecture: 0, correct: 10, total: 12, finished: true },
  { ago: 2, mode: "exam", correct: 9, total: 13, finished: true },
  { ago: 3, mode: "daily", correct: 10, total: 14, finished: true },
  { ago: 3, mode: "lecture", lecture: 3, correct: 9, total: 13, finished: true },
  { ago: 5, mode: "daily", correct: 9, total: 13, finished: true },
  { ago: 5, mode: "lecture", lecture: 4, correct: 3, total: 6, finished: false },
  { ago: 6, mode: "daily", correct: 8, total: 12, finished: true },
  { ago: 6, mode: "lecture", lecture: 1, correct: 7, total: 11, finished: true },
  { ago: 7, mode: "lecture", lecture: 0, correct: 8, total: 13, finished: true },
  { ago: 8, mode: "lecture", lecture: 3, correct: 6, total: 11, finished: true },
];

function schedule(standing: Standing, i: number, now: Date) {
  const inDays = (days: number) => new Date(now.getTime() + days * DAY);
  switch (standing) {
    case "new":
      return {};
    case "shaky":
      return { dueAt: inDays(-0.2 - (i % 2)), intervalDays: 1, ease: 1.9, reviewCount: 4, missCount: 2 + (i % 2), rightInARow: 0, lastReviewedAt: inDays(-1 - (i % 2)) };
    case "due":
      return { dueAt: inDays(-0.1 - (i % 3) * 0.5), intervalDays: 3, ease: 2.35, reviewCount: 2, missCount: 0, rightInARow: 2, lastReviewedAt: inDays(-3 - (i % 3)) };
    case "solid":
      return { dueAt: inDays(1 + (i % 6)), intervalDays: 7, ease: 2.45, reviewCount: 3, missCount: 0, rightInARow: 3, lastReviewedAt: inDays(-1 - (i % 3)) };
  }
}

/** Creates one guest with all of their data. `today` is the visitor's own day. */
export async function createGuest(tx: Prisma.TransactionClient, today: string, now = new Date()) {
  const guest = randomBytes(12).toString("hex");
  // Lists are ordered by id, so number them.
  let n = 0;
  const nextId = () => `g${guest}${String(n++).padStart(3, "0")}`;

  const user = await tx.user.create({
    data: {
      // Nobody can log in with this: .invalid is never a real address, and no
      // password matches a hash that isn't one.
      email: `guest-${guest}@guest.invalid`,
      password: "none",
      isGuest: true,
      guestSince: now,
      coins: COINS,
    },
  });
  const userId = user.id;

  const courses = COURSES.map(({ name, lectures }) => ({
    id: nextId(),
    name,
    lectures: lectures.map((lecture) => ({ ...lecture, id: nextId() })),
  }));
  const lectures = courses.flatMap((c) => c.lectures.map((l) => ({ ...l, courseId: c.id })));
  const biology = courses[1]!;
  const examId = nextId();

  await tx.course.createMany({ data: courses.map(({ id, name }) => ({ id, name, userId })) });
  await tx.lecture.createMany({ data: lectures.map(({ id, name, courseId }) => ({ id, name, courseId })) });
  await tx.flashcard.createMany({
    data: lectures.flatMap(({ id: lectureId, cards, standing }) =>
      cards.map(([question, answer], i) => ({ id: nextId(), question, answer, lectureId, ...schedule(standing(i), i, now) })),
    ),
  });
  await tx.exam.create({
    data: { id: examId, userId, courseId: biology.id, name: "Biology midterm", date: addDays(today, 9) },
  });
  await tx.examLecture.createMany({ data: biology.lectures.map(({ id: lectureId }) => ({ examId, lectureId })) });
  await tx.run.createMany({
    data: HISTORY.map(({ ago, mode, lecture, correct, total, finished }, i) => ({
      clientRunId: `${userId}:sample-${i}`,
      userId,
      mode,
      lectureId: lecture === undefined ? null : lectures[lecture]!.id,
      examId: mode === "exam" ? examId : null,
      correctAnswers: correct,
      totalQuestions: total,
      finished,
      seconds: 14 * total,
      answerCoins: correct * 18,
      trackCoins: correct * 4,
      bonusCoins: finished ? 30 : 0,
      playedAt: new Date(now.getTime() - ago * DAY - i * 60_000),
    })),
  });
  const days = [...new Set(HISTORY.map((h) => h.ago))];
  await tx.studyDay.createMany({
    data: days.map((ago) => {
      const runs = HISTORY.filter((h) => h.ago === ago);
      return {
        userId,
        day: addDays(today, -ago),
        answered: runs.reduce((sum, r) => sum + r.total, 0),
        correct: runs.reduce((sum, r) => sum + r.correct, 0),
        goalMet: true,
      };
    }),
  });
  return user;
}
