import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Results } from "../components/Results";
import { Runner } from "../components/Runner";
import { api } from "../lib/api";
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
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [flashcards, setFlashcards] = useState<Flashcard[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const [runId, setRunId] = useState(0);

  function handlePlayAgain() {
    setGameResult(null);
    setRunId((id) => id + 1);
  }

  useEffect(() => {
    api
      .get(`/courses/${courseId}/lectures/${lectureId}`)
      .then(setLecture)
      .catch(() => setError("Couldn't load lecture"));
    api
      .get(`/courses/${courseId}/lectures/${lectureId}/flashcards`)
      .then(setFlashcards)
      .catch(() => setError("Couldn't load flashcards"));
  }, [courseId, lectureId]);

  if (lecture === null || flashcards === null) {
    return <p className="p-8 text-sm text-gray-500">Loading...</p>;
  }

  if (flashcards.length < 2) {
    return (
      <div className="mx-auto max-w-lg p-8">
        <Link
          to={`/courses/${courseId}/lectures/${lectureId}`}
          className="text-sm text-gray-500 underline"
        >
          ← {lecture.name ?? "Untitled lecture"}
        </Link>
        <p className="mt-4 text-sm text-gray-500">
          This lecture needs at least 2 flashcards before you can play.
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

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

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
