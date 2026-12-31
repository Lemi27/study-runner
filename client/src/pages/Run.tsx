import { lazy, Suspense, useCallback, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { LoadState } from "../components/LoadState";
import { Results } from "../components/Results";
import { KeyLink, Page } from "../components/ui";
import { askable } from "../game/questions";
import type { RunResult } from "../game/RunStage";
import type { CharacterId } from "../game/view/character";
import type { WorldId } from "../game/view/worlds";
import { api } from "../lib/api";
import { localDay } from "../lib/days";
import { newRunId } from "../lib/pendingRuns";
import { useLoad } from "../lib/useLoad";
import type { Home, NextRun } from "../types";

// The 3D engine is most of the app's weight, so it loads on its own.
const RunStage = lazy(() =>
  import("../game/RunStage").then((m) => ({ default: m.RunStage })),
);

export type RunMode = "daily" | "lecture" | "exam";

/** Loads a run's cards, plays it, and shows how it went. */
export function Run({ mode }: { mode: RunMode }) {
  const params = useParams<{ courseId: string; lectureId: string; examId: string }>();
  const id = mode === "lecture" ? params.lectureId : params.examId;
  const from =
    mode === "lecture"
      ? `/courses/${params.courseId}/lectures/${params.lectureId}`
      : mode === "exam"
        ? "/exams"
        : "/";
  const navigate = useNavigate();
  const [runId, setRunId] = useState(newRunId);
  const [result, setResult] = useState<RunResult | null>(null);
  const { data, setData, error, retry } = useLoad(
    useCallback(async () => {
      const [next, home] = await Promise.all([
        api.get<NextRun>(`/runs/next?mode=${mode}${id ? `&id=${id}` : ""}`),
        api.get<Home>(`/me?day=${localDay()}`),
      ]);
      return { ...next, home };
    }, [mode, id]),
  );

  if (data === null) return <LoadState error={error} onRetry={retry} />;

  if (result !== null) {
    return (
      <Results
        runId={runId}
        mode={mode}
        id={id}
        cards={data.cards}
        result={result}
        doneTo={from}
        onPlayAgain={() => {
          // Fresh cards: what was just answered may no longer be due.
          setData(null);
          setResult(null);
          setRunId(newRunId());
          retry();
        }}
      />
    );
  }

  const cards = askable(data.cards, data.pool);
  if (cards.length === 0) {
    return (
      <Page title="Not enough cards" back={{ to: from, label: "Back" }}>
        <p className="text-lg">
          A run needs at least two flashcards with different questions and different answers, so there is
          something to choose between.
        </p>
        <KeyLink to={mode === "lecture" ? from : "/courses"} className="mt-6">
          Add flashcards
        </KeyLink>
      </Page>
    );
  }

  return (
    <Suspense fallback={<LoadState error={null} onRetry={retry} />}>
      <RunStage
        key={runId}
        cards={cards}
        pool={data.pool}
        world={data.home.world as WorldId}
        character={data.home.character as CharacterId}
        onEnd={setResult}
        onQuit={() => navigate(from)}
      />
    </Suspense>
  );
}
