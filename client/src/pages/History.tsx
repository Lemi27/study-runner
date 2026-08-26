import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import type { GameSession, Lecture } from "../types";

export function History() {
  const { courseId, lectureId } = useParams<{
    courseId: string;
    lectureId: string;
  }>();
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [sessions, setSessions] = useState<GameSession[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get(`/courses/${courseId}/lectures/${lectureId}`)
      .then(setLecture)
      .catch(() => setError("Couldn't load lecture"));
    api
      .get(`/game-sessions?lectureId=${lectureId}`)
      .then((data: GameSession[]) => {
        const sorted = [...data].sort(
          (a, b) => new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime(),
        );
        setSessions(sorted);
      })
      .catch(() => setError("Couldn't load session history"));
  }, [courseId, lectureId]);

  if (lecture === null || sessions === null) {
    return <p className="p-8 text-sm text-gray-500">Loading...</p>;
  }

  return (
    <div className="mx-auto max-w-lg p-8">
      <Link
        to={`/courses/${courseId}/lectures/${lectureId}`}
        className="text-sm text-gray-500 underline"
      >
        ← {lecture.name ?? "Untitled lecture"}
      </Link>
      <h1 className="mt-2 mb-6 text-2xl font-semibold">History</h1>

      {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

      <ul className="flex flex-col gap-2">
        {sessions.length === 0 && (
          <li className="text-sm text-gray-500">No runs yet — play a game!</li>
        )}
        {sessions.map((session) => (
          <li
            key={session.id}
            className="flex items-center justify-between rounded border border-gray-200 px-3 py-2"
          >
            <span className="text-sm text-gray-500">
              {new Date(session.playedAt).toLocaleString()}
            </span>
            <span>
              {session.correctAnswers} / {session.totalQuestions}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
