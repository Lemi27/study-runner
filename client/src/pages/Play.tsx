import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Results } from "../components/Results";
import { Runner } from "../components/Runner";
import { canPlay } from "../game/questions";
import { LoadState } from "../components/LoadState";
import { api } from "../lib/api";
import { newRunId } from "../lib/pendingRuns";
import { useLoad } from "../lib/useLoad";
import type { Flashcard, Lecture } from "../types";

type GameResult = {
  correctAnswers: number;
  totalQuestions: number;
};

export function Play() {
  const { courseId, lectureId } = useParams<{
    courseId: string;
    lectureId: string;
  }>();
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const [runId, setRunId] = useState(newRunId);
  const { data, error, retry } = useLoad(
    useCallback(async () => {
      const base = `/courses/${courseId}/lectures/${lectureId}`;
      const [lecture, flashcards] = await Promise.all([
        api.get<Lecture>(base),
        api.get<Flashcard[]>(`${base}/flashcards`),
      ]);
      return { lecture, flashcards };
    }, [courseId, lectureId]),
  );

  function handlePlayAgain() {
    setGameResult(null);
    setRunId(newRunId());
  }

  if (data === null) return <LoadState error={error} onRetry={retry} />;
  const { lecture, flashcards } = data;

  if (!canPlay(flashcards)) {
    return (
      <div className="mx-auto max-w-lg p-8">
        <Link
          to={`/courses/${courseId}/lectures/${lectureId}`}
          className="text-sm text-gray-500 underline"
        >
          ← {lecture.name ?? "Untitled lecture"}
        </Link>
        <p className="mt-4 text-sm text-gray-500">
          This lecture needs at least 2 flashcards with different answers before you can play.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <Link
        to={`/courses/${courseId}/lectures/${lectureId}`}
        className="text-sm text-gray-500 underline"
      >
        ← {lecture.name ?? "Untitled lecture"}
      </Link>
      <h1 className="mt-2 mb-6 text-2xl font-semibold">Play</h1>

      {gameResult === null ? (
        <Runner
          key={runId}
          flashcards={flashcards}
          onGameOver={(correctAnswers, totalQuestions) =>
            setGameResult({ correctAnswers, totalQuestions })
          }
        />
      ) : (
        <Results
          runId={runId}
          courseId={courseId!}
          lectureId={lectureId!}
          correctAnswers={gameResult.correctAnswers}
          totalQuestions={gameResult.totalQuestions}
          onPlayAgain={handlePlayAgain}
        />
      )}
    </div>
  );
}
