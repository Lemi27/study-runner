import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { LoadState } from "../components/LoadState";
import { Results } from "../components/Results";
import { KeyLink, Page } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { askable } from "../game/questions";
import type { RunResult } from "../game/RunStage";
import type { CharacterId } from "../game/view/character";
import type { WorldId } from "../game/view/worlds";
import { api } from "../lib/api";
import { demoRunStarted, isFirstDemoRun } from "../lib/demo";
import { localDay } from "../lib/days";
import { endDraft, flushPending, newRunId, releaseDraft, storeRun } from "../lib/pendingRuns";
import { useLoad } from "../lib/useLoad";
import type { Home, NextRun } from "../types";

// The 3D engine is most of the app's weight, so it loads on its own.
const loadStage = () => import("../game/RunStage");
const RunStage = lazy(() => loadStage().then((m) => ({ default: m.RunStage })));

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
  const { userId } = useAuth();
  const [runId, setRunId] = useState(newRunId);
  const [result, setResult] = useState<RunResult | null>(null);
  const ended = useRef<string | null>(null);
  const { data, setData, error, retry } = useLoad(
    useCallback(async () => {
      const [next, home] = await Promise.all([
        api.get<NextRun>(`/runs/next?mode=${mode}${id ? `&id=${id}` : ""}${mode !== "lecture" && isFirstDemoRun() ? "&first=1" : ""}`),
        api.get<Home>(`/me?day=${localDay()}`),
      ]);
      return { ...next, home };
    }, [mode, id]),
  );

  // Alongside the cards instead of after them. If it fails, drawing it tries again.
  useEffect(() => {
    loadStage().catch(() => {});
  }, []);

  const store = useCallback(
    (run: RunResult, draft: boolean) => {
      if (userId === null) return;
      const body = {
        clientRunId: runId,
        mode,
        ...(mode === "lecture" && { lectureId: id }),
        ...(mode === "exam" && { examId: id }),
        finished: run.finished,
        seconds: run.seconds,
        coins: run.coins,
        day: localDay(),
        playedAt: new Date().toISOString(),
        answers: run.reviews.map(({ cardId, correct }) => ({ cardId, correct })),
      };
      storeRun(userId, "/runs", body, { draft });
    },
    [userId, runId, mode, id],
  );
  // Leaving by the browser's back button still counts what was answered.
  useEffect(
    () => () => {
      if (ended.current === runId) return;
      endDraft(runId);
      void flushPending();
    },
    [runId],
  );

  if (data === null) return <LoadState tabs={false} error={error} onRetry={retry} />;

  if (result !== null) {
    return (
      <Results
        runId={runId}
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
    <Suspense fallback={<LoadState tabs={false} error={null} onRetry={retry} />}>
      <RunStage
        key={runId}
        cards={cards}
        pool={data.pool}
        world={data.home.world as WorldId}
        character={data.home.character as CharacterId}
        inOrder={data.inOrder}
        quickStart={isFirstDemoRun()}
        onProgress={(run) => {
          demoRunStarted();
          store(run, true);
        }}
        onClose={() => releaseDraft(runId)}
        onEnd={(run) => {
          ended.current = runId;
          store(run, false);
          setResult(run);
        }}
        onQuit={() => navigate(from)}
      />
    </Suspense>
  );
}
