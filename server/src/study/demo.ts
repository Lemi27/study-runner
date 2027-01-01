import type { PrismaClient } from "../generated/prisma/client.js";

/** For local testing only (npm run demo). Sign-up refuses this address. */
export const LOCAL_DEMO_EMAIL = "demo@study.runner";

export type Pair = [question: string, answer: string];

/**
 * A ready-made course, so a new player can run straight away. Each lecture
 * goes from easy (5 cards) to medium (3) to hard (2). Tests work out every
 * answer again.
 */
export const DEMO: { name: string; lectures: { name: string; cards: Pair[] }[] } = {
  name: "Math",
  lectures: [
    {
      name: "Addition",
      cards: [
        ["7 + 5", "12"],
        ["8 + 6", "14"],
        ["9 + 7", "16"],
        ["15 + 6", "21"],
        ["23 + 8", "31"],
        ["48 + 27", "75"],
        ["36 + 29", "65"],
        ["57 + 38", "95"],
        ["178 + 246", "424"],
        ["267 + 147", "414"],
      ],
    },
    {
      name: "Subtraction",
      cards: [
        ["15 − 8", "7"],
        ["17 − 9", "8"],
        ["13 − 7", "6"],
        ["20 − 9", "11"],
        ["24 − 9", "15"],
        ["83 − 36", "47"],
        ["91 − 54", "37"],
        ["100 − 43", "57"],
        ["402 − 157", "245"],
        ["800 − 366", "434"],
      ],
    },
    {
      name: "Multiplication",
      cards: [
        ["6 × 7", "42"],
        ["8 × 4", "32"],
        ["5 × 9", "45"],
        ["7 × 8", "56"],
        ["6 × 9", "54"],
        ["12 × 8", "96"],
        ["15 × 6", "90"],
        ["13 × 7", "91"],
        ["17 × 14", "238"],
        ["24 × 18", "432"],
      ],
    },
    {
      name: "Division",
      cards: [
        ["36 ÷ 4", "9"],
        ["56 ÷ 8", "7"],
        ["40 ÷ 8", "5"],
        ["42 ÷ 7", "6"],
        ["24 ÷ 3", "8"],
        ["96 ÷ 6", "16"],
        ["84 ÷ 7", "12"],
        ["75 ÷ 5", "15"],
        ["252 ÷ 14", "18"],
        ["306 ÷ 18", "17"],
      ],
    },
    {
      name: "Exponents & Roots",
      cards: [
        ["5²", "25"],
        ["√49", "7"],
        ["3²", "9"],
        ["√64", "8"],
        ["6²", "36"],
        ["4³", "64"],
        ["√144", "12"],
        ["15²", "225"],
        ["2⁸", "256"],
        ["³√216", "6"],
      ],
    },
  ],
};

/** A guest's first run, in this order: six easy, three medium, three hard. */
export const FIRST_RUN = [
  "7 + 5", "15 − 8", "6 × 7", "36 ÷ 4", "5²", "√64",
  "48 + 27", "12 × 8", "4³",
  "402 − 157", "252 ÷ 14", "2⁸",
];

const everyCard = DEMO.lectures.flatMap((l) => l.cards);

/**
 * Pairs of wrong answers near the right one, from the other cards: both
 * smaller, one of each, or both bigger. Picking a pair at random then makes the
 * right answer smallest, middle or biggest about equally often.
 */
function closePairs(answer: string): string[][] {
  const right = Number(answer);
  const near = [...new Set(everyCard.map(([, a]) => Number(a)))]
    .filter((n) => n !== right && Math.abs(n - right) <= Math.max(3, right * 0.3))
    .sort((a, b) => Math.abs(a - right) - Math.abs(b - right));
  const below = near.filter((n) => n < right).slice(0, 2);
  const above = near.filter((n) => n > right).slice(0, 2);
  return [below, [below[0], above[0]], above]
    .map((pair) => pair.filter((n) => n !== undefined).map(String))
    .filter((pair) => pair.length === 2);
}

const wrongByCard = new Map(everyCard.map(([q, a]) => [`${q}\n${a}`, closePairs(a)]));

/** Pairs of good wrong answers for a sample card; undefined for anyone's own cards. */
export function closeAnswers(question: string, answer: string): string[][] | undefined {
  return wrongByCard.get(`${question}\n${answer}`);
}

/** The first-run cards in their order, or null if any was changed or deleted. */
export function pickFirstRun<T extends { question: string; answer: string }>(cards: T[]): T[] | null {
  const picked = FIRST_RUN.flatMap(
    (question) => cards.find((c) => c.question === question && closeAnswers(question, c.answer)) ?? [],
  );
  return picked.length === FIRST_RUN.length ? picked : null;
}

export async function addDemoCourse(prisma: PrismaClient, userId: string) {
  const course = await prisma.course.create({ data: { name: DEMO.name, userId } });
  for (const { name, cards } of DEMO.lectures) {
    await prisma.lecture.create({
      data: {
        name,
        courseId: course.id,
        flashcards: { create: cards.map(([question, answer]) => ({ question, answer })) },
      },
    });
  }
  return course;
}
