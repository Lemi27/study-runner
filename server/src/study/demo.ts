import type { PrismaClient } from "../generated/prisma/client.js";

/** For local testing only (npm run demo). Sign-up refuses this address. */
export const LOCAL_DEMO_EMAIL = "demo@study.runner";

export type Pair = [question: string, answer: string];

/** A ready-made course, so a new player can run straight away. */
export const DEMO = {
  name: "Demo: Study Runner sampler",
  lectures: [
    {
      name: "How memory works",
      cards: [
        ["What is pulling an answer from memory, instead of rereading it, called?", "Active recall"],
        ["What is spreading study over days instead of cramming called?", "Spaced repetition"],
        ["Which brain structure is key to forming new long-term memories?", "Hippocampus"],
        ["Who first plotted the forgetting curve?", "Hermann Ebbinghaus"],
        ["What is mixing different topics in one study session called?", "Interleaving"],
        ["What is grouping items into larger meaningful units called?", "Chunking"],
        ["Which memory system holds what you are thinking about right now?", "Working memory"],
        ["When does the brain do much of its memory consolidation?", "During sleep"],
        ["What does the testing effect say?", "Being tested on something helps you remember it"],
        ["What is memory for how to do things, like cycling, called?", "Procedural memory"],
        ["What is memory for personal events called?", "Episodic memory"],
        ["What is memory for facts and meanings called?", "Semantic memory"],
      ],
    },
    {
      name: "Cell biology basics",
      cards: [
        ["Which organelle makes most of a cell's ATP?", "Mitochondrion"],
        ["Which structure builds proteins from mRNA?", "Ribosome"],
        ["Where is most DNA kept in a eukaryotic cell?", "Nucleus"],
        ["Which organelle modifies and packages proteins for export?", "Golgi apparatus"],
        ["Where does photosynthesis happen in a plant cell?", "Chloroplast"],
        ["Which organelle digests waste and worn-out parts?", "Lysosome"],
        ["What is the movement of water across a semipermeable membrane called?", "Osmosis"],
        ["What is the plant cell wall mainly made of?", "Cellulose"],
        ["How many chromosomes does a typical human body cell have?", "46"],
        ["How many chromosomes does a human sperm or egg cell have?", "23"],
        ["Which division produces two genetically identical cells?", "Mitosis"],
        ["Which division produces sperm and egg cells?", "Meiosis"],
      ],
    },
    {
      name: "World capitals",
      cards: [
        ["Australia", "Canberra"],
        ["Canada", "Ottawa"],
        ["Brazil", "Brasília"],
        ["Türkiye", "Ankara"],
        ["New Zealand", "Wellington"],
        ["Morocco", "Rabat"],
        ["Switzerland", "Bern"],
        ["Vietnam", "Hanoi"],
        ["Kenya", "Nairobi"],
        ["Ethiopia", "Addis Ababa"],
        ["Pakistan", "Islamabad"],
        ["Kazakhstan", "Astana"],
      ].map(([country, capital]): Pair => [`What is the capital of ${country}?`, capital!]),
    },
  ] as { name: string; cards: Pair[] }[],
};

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
