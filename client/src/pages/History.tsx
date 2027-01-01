import { useCallback } from "react";
import { useParams } from "react-router-dom";
import { LoadState } from "../components/LoadState";
import { Page } from "../components/ui";
import { api } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import type { Lecture, PastRun } from "../types";

/** A lecture's past runs, newest first. */
export function History() {
  const { courseId, lectureId } = useParams<{ courseId: string; lectureId: string }>();
  const base = `/courses/${courseId}/lectures/${lectureId}`;
  const { data, error, retry } = useLoad(
    useCallback(async () => {
      const [lecture, runs] = await Promise.all([
        api.get<Lecture>(base),
        api.get<PastRun[]>(`/runs?lectureId=${lectureId}`),
      ]);
      return { lecture, runs };
    }, [base, lectureId]),
    `${base}/history`,
  );
  if (data === null) return <LoadState error={error} onRetry={retry} />;
  const { lecture, runs } = data;
  const best = Math.max(0, ...runs.map((r) => r.correctAnswers));

  return (
    <Page title="Past runs" back={{ to: base, label: lecture.name ?? "Untitled lecture" }}>
      {runs.length === 0 ? (
        <p className="text-lg">No runs of this lecture yet. Daily and exam runs aren't listed here.</p>
      ) : (
        <p className="mb-4 text-lg">
          Best run: <strong>{best} right</strong>
        </p>
      )}
      <ul className="rows">
        {runs.map((run) => (
          <li key={run.id} className="flex min-h-14 items-center justify-between gap-4 py-2">
            <span>
              {new Date(run.playedAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
              {run.finished && <span className="font-bold text-mat-dark"> finished</span>}
            </span>
            <span className="shrink-0 text-lg font-black tabular-nums">
              {run.correctAnswers} of {run.totalQuestions}
            </span>
          </li>
        ))}
      </ul>
    </Page>
  );
}
