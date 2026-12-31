import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import type { Card } from "../game/questions";
import type { RunResult } from "../game/RunStage";
import { errorMessage } from "../lib/api";
import { sendStoredRun, storeRun } from "../lib/pendingRuns";

type ResultsProps = {
  runId: string;
  courseId: string;
  lectureId: string;
  cards: Card[];
  result: RunResult;
  onPlayAgain: () => void;
};

export function Results({ runId, courseId, lectureId, cards, result, onPlayAgain }: ResultsProps) {
  const { userId } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const { reviews } = result;
  const correct = reviews.filter((r) => r.correct).length;
  const missed = cards.filter((c) => reviews.some((r) => r.cardId === c.id && !r.correct));

  useEffect(() => {
    if (userId === null) return;
    storeRun(userId, "/game-sessions", {
      clientRunId: runId,
      lectureId,
      correctAnswers: correct,
      totalQuestions: reviews.length,
    });
    sendStoredRun(runId).catch((err) => setError(errorMessage(err)));
  }, [userId, runId, lectureId, correct, reviews.length]);

  return (
    <div className="mx-auto max-w-lg p-6 pb-28">
      <h1 className="shout pt-4 text-5xl">{result.finished ? "You made it!" : "Good run"}</h1>
      <p className="mt-3 text-xl">
        <strong>
          {correct} of {reviews.length}
        </strong>{" "}
        answers right, {result.coins} coins picked up.
      </p>
      {error && (
        <p role="alert" className="mt-3 font-bold text-coral-dark">
          {error.replace(/\.?$/, ".")} Your run is kept on this device and will be sent later.
        </p>
      )}

      {missed.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-xl font-black">Worth another look</h2>
          <ul className="mt-3 divide-y-2 divide-rule border-y-2 border-rule">
            {missed.map((card) => {
              const picks = [
                ...new Set(reviews.filter((r) => r.cardId === card.id && !r.correct).map((r) => r.chosen)),
              ];
              const fixed = reviews.findLast((r) => r.cardId === card.id)!.correct;
              return (
                <li key={card.id} className="py-4 break-words">
                  <p>{card.question}</p>
                  <p className="mt-1 text-lg font-black text-mat-dark">{card.answer}</p>
                  <p className="mt-1 text-sm text-ink-soft">
                    You picked <span className="line-through">{picks.join(", ")}</span>
                    {fixed && ", then got it right"}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        reviews.length > 0 && <p className="mt-6 text-lg">Nothing missed. Clean run.</p>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t-2 border-rule bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-lg gap-3">
          <button onClick={onPlayAgain} className="key flex-1 bg-sun py-4 text-lg font-black [--edge:var(--color-sun-dark)]">
            Run again
          </button>
          <Link to={`/courses/${courseId}/lectures/${lectureId}`} className="grid place-items-center px-4 font-bold underline underline-offset-4">
            Done
          </Link>
        </div>
      </div>
    </div>
  );
}
