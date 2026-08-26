import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ApiError } from "../lib/api";
import type { GameSession } from "../types";

type ResultsProps = {
  courseId: string;
  lectureId: string;
  correctAnswers: number;
  totalQuestions: number;
  onPlayAgain: () => void;
};

export function Results({
  courseId,
  lectureId,
  correctAnswers,
  totalQuestions,
  onPlayAgain,
}: ResultsProps) {
  const [personalBest, setPersonalBest] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .post("/game-sessions", { lectureId, correctAnswers, totalQuestions })
      .then(() => api.get(`/game-sessions?lectureId=${lectureId}`))
      .then((sessions: GameSession[]) => {
        const best = sessions.reduce(
          (max, session) => Math.max(max, session.correctAnswers),
          0,
        );
        setPersonalBest(best);
      })
      .catch((err) =>
        setError(err instanceof ApiError ? err.message : "Something went wrong"),
      );
  }, [lectureId, correctAnswers, totalQuestions]);

  return (
    <div className="flex flex-col items-center gap-3 py-8">
      <p className="text-lg font-semibold">Game Over</p>
      <p>
        You got {correctAnswers} / {totalQuestions} correct
      </p>
      {personalBest !== null && (
        <p className="text-sm text-gray-500">Personal best: {personalBest}</p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="mt-2 flex gap-2">
        <button
          onClick={onPlayAgain}
          className="rounded bg-gray-900 px-4 py-2 text-white"
        >
          Play Again
        </button>
        <Link
          to={`/courses/${courseId}/lectures/${lectureId}`}
          className="rounded border border-gray-300 px-4 py-2"
        >
          Back to Lecture
        </Link>
      </div>
    </div>
  );
}
