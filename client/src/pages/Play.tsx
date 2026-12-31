import { lazy, Suspense, useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { LoadState } from "../components/LoadState";
import { Results } from "../components/Results";
import { canPlay } from "../game/questions";
import type { RunResult } from "../game/RunStage";
import { api } from "../lib/api";
import { newRunId } from "../lib/pendingRuns";
import { useLoad } from "../lib/useLoad";
import type { Flashcard } from "../types";

// The 3D engine is most of the app's weight, so only runs load it.
const RunStage = lazy(() =>
  import("../game/RunStage").then((m) => ({ default: m.RunStage })),
);

export function Play() {
  const { courseId, lectureId } = useParams<{ courseId: string; lectureId: string }>();
  const navigate = useNavigate();
  const [result, setResult] = useState<RunResult | null>(null);
  const [runId, setRunId] = useState(newRunId);
  const lecture = `/courses/${courseId}/lectures/${lectureId}`;
  const {
    data: cards,
    error,
    retry,
  } = useLoad(useCallback(() => api.get<Flashcard[]>(`${lecture}/flashcards`), [lecture]));

  if (cards === null) return <LoadState error={error} onRetry={retry} />;

  if (!canPlay(cards)) {
    return (
      <div className="mx-auto max-w-lg p-8">
        <p>This lecture needs at least 2 flashcards with different answers before you can play.</p>
        <Link to={lecture} className="mt-4 inline-block font-bold underline">
          Add flashcards
        </Link>
      </div>
    );
  }

  if (result !== null) {
    return (
      <Results
        runId={runId}
        courseId={courseId!}
        lectureId={lectureId!}
        cards={cards}
        result={result}
        onPlayAgain={() => {
          setResult(null);
          setRunId(newRunId());
        }}
      />
    );
  }

  return (
    <Suspense fallback={<LoadState error={null} onRetry={retry} />}>
      <RunStage
        key={runId}
        cards={cards}
        pool={cards}
        world="desk"
        character="rubi"
        onEnd={setResult}
        onQuit={() => navigate(lecture)}
      />
    </Suspense>
  );
}
