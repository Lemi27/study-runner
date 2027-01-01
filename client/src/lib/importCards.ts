import { normalise } from "../game/questions";

export type Draft = { question: string; answer: string };
export type Parsed = {
  cards: Draft[];
  /** Lines that weren't understood, so nothing disappears silently. */
  skipped: string[];
};

/** Removes list marks and bold or code marks around a whole piece of text. */
function tidy(text: string): string {
  let result = text.trim();
  const wrapped = /^(\*\*|__|`)(.+)\1$/.exec(result);
  if (wrapped && !wrapped[2].includes(wrapped[1])) result = wrapped[2].trim();
  return result;
}

function withoutBullet(line: string): string {
  return line.replace(/^\s*(?:[-*•]\s+|\d{1,3}[.)]\s+)/, "").trim();
}

const Q = /^(?:\*\*)?(?:q|question|front)(?:\s*\d+)?\s*[:.)](?:\*\*)?\s*/i;
const A = /^(?:\*\*)?(?:a|answer|back)(?:\s*\d+)?\s*[:.)](?:\*\*)?\s*/i;

function parseQuestionAnswer(lines: string[]): Parsed {
  const cards: Draft[] = [];
  const skipped: string[] = [];
  let card: Draft | null = null;
  let part: keyof Draft = "question";
  for (const raw of lines) {
    const line = withoutBullet(raw);
    if (line === "") continue;
    if (Q.test(line)) {
      card = { question: line.replace(Q, ""), answer: "" };
      part = "question";
      cards.push(card);
    } else if (A.test(line) && card !== null) {
      part = "answer";
      card.answer = line.replace(A, "");
    } else if (card !== null) card[part] += `${card[part] ? " " : ""}${line}`;
    else skipped.push(line);
  }
  return { cards, skipped };
}

type Splitter = (line: string) => [string, string] | null;

function splitOn(separator: string | RegExp): Splitter {
  return (line) => {
    const match = typeof separator === "string" ? line.indexOf(separator) : line.search(separator);
    if (match < 0) return null;
    const length = typeof separator === "string" ? separator.length : separator.exec(line)![0].length;
    return [line.slice(0, match), line.slice(match + length)];
  };
}

function splitTable(line: string): [string, string] | null {
  if (!line.includes("|")) return null;
  const cells = line.replace(/^\s*\|/, "").replace(/\|\s*$/, "").split("|");
  return cells.length === 2 ? [cells[0], cells[1]] : null;
}

// Most deliberate first. The whole paste uses one, so a dash inside a sentence
// is never mistaken for a divider when the cards are divided by "::".
const SPLITTERS: Splitter[] = [
  splitOn(" :: "),
  splitOn("\t"),
  splitOn("::"),
  splitTable,
  splitOn(/\s+[–—-]\s+/),
  splitOn(/\s+=\s+/),
  splitOn(/:\s+/),
];

/**
 * Reads pasted cards: "question :: answer" lines, Q:/A: pairs, Quizlet or
 * spreadsheet columns (tabs), Markdown tables, and "term - meaning" lists.
 */
export function parseCards(text: string): Parsed {
  const lines = text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((l) => !/^\s*(```.*|#{1,6}\s.*|[-*_]{3,})\s*$/.test(l));

  if (lines.some((l) => Q.test(withoutBullet(l))) && lines.some((l) => A.test(withoutBullet(l)))) {
    const { cards, skipped } = parseQuestionAnswer(lines);
    return { cards: cards.map(({ question, answer }) => ({ question: tidy(question), answer: tidy(answer) })), skipped };
  }

  const filled = lines.filter((l) => l.trim() !== "");
  const split =
    SPLITTERS.find((s) => filled.filter((l) => s(l) !== null).length >= Math.max(1, filled.length * 0.5)) ??
    SPLITTERS.find((s) => filled.some((l) => s(l) !== null));
  const cards: Draft[] = [];
  const skipped: string[] = [];
  for (const line of filled) {
    // Table rulings and header rows
    if (/^[\s|:-]+$/.test(line)) continue;
    const pair = split?.(line);
    const question = pair ? tidy(withoutBullet(pair[0])) : "";
    const answer = pair ? tidy(pair[1]) : "";
    if (/^(question|front|term)$/i.test(question) && /^(answer|back|definition|meaning)$/i.test(answer)) continue;
    if (question === "" || answer === "") skipped.push(line.trim());
    else cards.push({ question, answer });
  }
  return { cards, skipped };
}

/** Drops cards already in the lecture or repeated in the paste. */
export function withoutRepeats(cards: Draft[], existing: Draft[]) {
  const key = (c: Draft) => `${normalise(c.question)}\n${normalise(c.answer)}`;
  const seen = new Set(existing.map(key));
  const fresh = cards.filter((card) => {
    if (seen.has(key(card))) return false;
    seen.add(key(card));
    return true;
  });
  return { cards: fresh, repeats: cards.length - fresh.length };
}

/** What to paste into Claude, Gemini or another assistant, before the notes. */
export function aiPrompt(lecture: string): string {
  return `Turn my notes below into flashcards for the topic "${lecture}".

I will be quizzed with multiple-choice questions, where the wrong options are the answers of my other cards. So:
- Test one fact per card, and make each question clear on its own.
- Keep answers short: a word, a number or a phrase of at most 10 words.
- Give every card a different answer, and keep answers of the same kind similar in style and length.
- Only use what is in my notes. If something looks wrong or unclear, leave it out.
- Cover everything important. Don't pad with trivia.

Reply with one code block and nothing else. Put one card on each line, exactly like this:
question :: answer

My notes:
`;
}

/** Copies text, also on plain-http addresses where the clipboard API is off. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    area.setSelectionRange(0, text.length);
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  }
}
