import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { LoadState } from "../components/LoadState";
import { api } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import type { GameSession, Lecture } from "../types";

export function History() {
  const { courseId, lectureId } = useParams<{
    courseId: string;
    lectureId: string;
  }>();
  const { data, error, retry } = useLoad(
    useCallback(async () => {
      const [lecture, sessions] = await Promise.all([
        api.get<Lecture>(`/courses/${courseId}/lectures/${lectureId}`),
        api.get<GameSession[]>(`/game-sessions?lectureId=${lectureId}`),
      ]);
      sessions.sort((a, b) => b.playedAt.localeCompare(a.playedAt));
      return { lecture, sessions };
    }, [courseId, lectureId]),
  );

  if (data === null) return <LoadState error={error} onRetry={retry} />;
  const { lecture, sessions } = data;

  return (
    <div className="mx-auto max-w-lg p-8">
      <Link
        to={`/courses/${courseId}/lectures/${lectureId}`}
        className="text-sm text-gray-500 underline"
      >
        ← {lecture.name ?? "Untitled lecture"}
      </Link>
      <h1 className="mt-2 mb-6 text-2xl font-semibold">History</h1>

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
