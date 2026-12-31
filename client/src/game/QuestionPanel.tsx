import { useEffect, useRef, useState } from "react";
import type { Gate } from "./game";
import { isShort } from "./questions";
import { DOOR_COLORS, DOOR_LETTERS } from "./view/gate";

type QuestionPanelProps = {
  gate: Gate;
  missed: boolean;
  lives: number;
  focus: number | null;
  onAnswer: (lane: number) => void;
  onCarryOn: () => void;
};

const EDGES = ["#c4203f", "#c98500", "#1553c0"];

function textSize(text: string, large: string, medium: string, small: string) {
  if (text.length <= 40) return large;
  return text.length <= 120 ? medium : small;
}

function Letter({ lane }: { lane: number }) {
  return (
    <span
      className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-xl font-black"
      style={{ color: EDGES[lane] }}
    >
      {DOOR_LETTERS[lane]}
    </span>
  );
}

/** The question at a gate. Each answer matches the door of its colour. */
export function QuestionPanel({ gate, missed, lives, focus, onAnswer, onCarryOn }: QuestionPanelProps) {
  // A swipe still in progress when the gate opens mustn't pick an answer.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), 300);
    return () => window.clearTimeout(timer);
  }, []);
  // Screen readers start reading from here; keyboards tab on to the answers.
  const text = useRef<HTMLParagraphElement>(null);
  useEffect(() => text.current?.focus({ preventScroll: true }), []);

  const { question, answer } = gate.card;
  const right = gate.options.indexOf(answer);
  return (
    <div
      data-panel
      className="rise absolute inset-x-0 bottom-0 mx-auto max-h-[66svh] max-w-2xl touch-pan-y overflow-y-auto rounded-t-[1.75rem] bg-white px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink sm:bottom-6 sm:rounded-[1.75rem] sm:px-7 sm:pb-7"
      role="dialog"
      aria-modal
      aria-label={missed ? "The right answer" : "Question"}
    >
      <p ref={text} tabIndex={-1} className={`text-center outline-none font-bold text-balance break-words ${isShort(question) ? "text-5xl" : textSize(question, "text-2xl", "text-xl", "text-lg")}`}>
        {question}
      </p>
      {missed ? (
        <div className="mt-4">
          <p className="text-center font-bold text-ink-soft">The answer is</p>
          <div
            className={`mt-2 flex items-center gap-3 rounded-2xl p-4 font-bold text-white ${textSize(answer, "text-2xl", "text-lg", "text-base")}`}
            style={{ background: "#0f7f55" }}
          >
            <Letter lane={right} />
            <span className="min-w-0 break-words">{answer}</span>
          </div>
          <p className="mt-3 text-center text-ink-soft">
            You picked <span className="break-words line-through">{gate.options[gate.chosen!]}</span>
            {lives > 0 && ". This card comes back soon."}
          </p>
          <button
            onClick={() => ready && onCarryOn()}
            className="key mt-4 w-full bg-sun py-4 text-xl font-black [--edge:var(--color-sun-dark)]"
          >
            {lives > 0 ? "Got it, keep running" : "See results"}
          </button>
        </div>
      ) : (
        <div className="mt-4 grid gap-3.5">
          {gate.options.map((option, lane) => (
            <button
              key={lane}
              onClick={() => ready && onAnswer(lane)}
              className={`key flex min-h-15 w-full items-center gap-3 px-3.5 py-2.5 text-left font-bold ${lane === 1 ? "text-ink" : "text-white"} ${focus === lane ? "ring-4 ring-ink" : ""} ${textSize(option, "text-xl", "text-lg", "text-base")}`}
              style={{ background: ["#d92b4c", DOOR_COLORS[1], "#1f69e6"][lane], ["--edge" as string]: EDGES[lane] }}
            >
              <Letter lane={lane} />
              <span className="min-w-0 break-words">{option}</span>
            </button>
          ))}
          <p className="hidden text-center text-sm text-ink-soft pointer-fine:block">
            Click a door, or press {gate.options.map((_, i) => i + 1).join(", ")}
          </p>
        </div>
      )}
    </div>
  );
}
