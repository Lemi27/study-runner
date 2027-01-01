import { describe, expect, it } from "vitest";
import { parseCards, withoutRepeats } from "./importCards";

const pairs = (text: string) => parseCards(text).cards.map((c) => [c.question, c.answer]);

describe("reading pasted cards", () => {
  it("reads what the AI prompt asks for, with chatter around it", () => {
    const { cards, skipped } = parseCards(`Here are your flashcards:

\`\`\`text
What is 2 + 2? :: 4
Which header declares std::vector? :: <vector>
Half-life of C-14 - roughly? :: 5,730 years
\`\`\`
`);
    expect(cards).toEqual([
      { question: "What is 2 + 2?", answer: "4" },
      { question: "Which header declares std::vector?", answer: "<vector>" },
      { question: "Half-life of C-14 - roughly?", answer: "5,730 years" },
    ]);
    expect(skipped).toEqual(["Here are your flashcards:"]);
  });

  it("strips numbering, bullets and bold, but not numbers that matter", () => {
    expect(pairs("1. **Capital of Peru** :: Lima\n- Capital of Chile :: **Santiago**\n1945 :: End of WWII")).toEqual([
      ["Capital of Peru", "Lima"],
      ["Capital of Chile", "Santiago"],
      ["1945", "End of WWII"],
    ]);
  });

  it("reads tabs, tables, Q/A pairs and dashes", () => {
    expect(pairs("mitosis\tcell division\nmeiosis\tmakes gametes")).toHaveLength(2);
    expect(pairs("| Question | Answer |\n|---|:---:|\n| H2O | Water |\n| NaCl | Salt |")).toEqual([["H2O", "Water"], ["NaCl", "Salt"]]);
    expect(pairs("Q: What is DNA?\nA: A molecule\nthat stores genes\n\n**Q2:** RNA?\n**A2:** Single stranded")).toEqual([
      ["What is DNA?", "A molecule that stores genes"],
      ["RNA?", "Single stranded"],
    ]);
    expect(pairs("osmosis - water crossing a membrane\nATP – energy carrier")).toEqual([
      ["osmosis", "water crossing a membrane"],
      ["ATP", "energy carrier"],
    ]);
  });

  it("keeps negative numbers, Windows line ends and empty input safe", () => {
    expect(pairs("Charge of an electron :: -1\r\nFreezing :: 0 °C\r\n")).toEqual([
      ["Charge of an electron", "-1"],
      ["Freezing", "0 °C"],
    ]);
    expect(parseCards("  \n ")).toEqual({ cards: [], skipped: [] });
    expect(parseCards("just a sentence").skipped).toEqual(["just a sentence"]);
    expect(parseCards("half a card ::").skipped).toHaveLength(1);
  });
});

it("leaves out repeats, inside the paste and already saved", () => {
  const card = (question: string, answer: string) => ({ question, answer });
  const { cards, repeats } = withoutRepeats(
    [card("a", "1"), card("A ", "1"), card("b", "2"), card("a", "3")],
    [card("B", "2")],
  );
  expect(cards).toEqual([card("a", "1"), card("a", "3")]);
  expect(repeats).toBe(2);
});
