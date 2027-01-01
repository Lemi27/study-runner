import { useEffect, useState } from "react";
import type { RunResult } from "../game/RunStage";
import { isShort } from "../game/questions";
import { primeSound } from "../game/sound";
import { errorMessage } from "../lib/api";
import { flushPending, isRejected, sendStoredRun } from "../lib/pendingRuns";
import { remember } from "../lib/pageCache";
import { pageKey } from "../lib/useLoad";
import type { RunCard, SavedRun } from "../types";
import { CoinIcon } from "./CoinIcon";
import { ErrorLine, Key, KeyLink } from "./ui";
import { Week } from "./Week";

type ResultsProps = {
  runId: string;
  cards: RunCard[];
  result: RunResult;
  doneTo: string;
  onPlayAgain: () => void;
};

export function Results({ runId, cards, result, doneTo, onPlayAgain }: ResultsProps) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedRun | null>(null);
  const { reviews } = result;
  const correct = reviews.filter((r) => r.correct).length;
  const missed = cards.filter((c) => reviews.some((r) => r.cardId === c.id && !r.correct));

  // The run is already stored on the device; this sends it.
  useEffect(() => {
    let gone = false;
    const homeKey = pageKey("home");
    sendStoredRun<SavedRun>(runId).then(
      (answer) => {
        if (!gone && answer) {
          setSaved(answer);
          // Unless another tab logged somebody else in.
          if (pageKey("home") === homeKey) remember(homeKey, answer.home);
        }
        void flushPending();
      },
      (err) => {
        if (gone) return;
        setError(
          isRejected(err)
            ? "The server couldn't read this run, so it wasn't counted."
            : `${errorMessage(err).replace(/\.?$/, ".")} Your run is kept on this device and will be sent later.`,
        );
      },
    );
    return () => {
      gone = true;
    };
  }, [runId]);

  return (
    <div className="notebook pb-36">
      <main className="mx-auto max-w-2xl pt-[max(2rem,env(safe-area-inset-top))]">
        <h1 className="shout text-5xl">{result.finished ? "You made it!" : reviews.length > 0 ? "Good run" : "Short run"}</h1>
        <p className="mt-3 text-xl">
          {reviews.length === 0 ? (
            "It ended before the first gate. The next one is yours."
          ) : (
            <>
              <strong>
                {correct} of {reviews.length}
              </strong>{" "}
              answers right.
            </>
          )}
        </p>

        {error && (
          <ErrorLine>{error}</ErrorLine>
        )}
        {saved && <Earned saved={saved} />}

        {missed.length > 0 && (
          <section className="mt-9">
            <h2 className="text-xl font-black">Worth another look</h2>
            <ul className="rows mt-3">
              {missed.map((card) => {
                const mine = reviews.filter((r) => r.cardId === card.id);
                const picks = [...new Set(mine.filter((r) => !r.correct).map((r) => r.chosen))];
                return (
                  <li key={card.id} className="py-4 break-words">
                    <p className={`${isShort(card.question) ? "text-2xl" : ""}`}>{card.question}</p>
                    <p className="mt-1 text-xl font-black text-mat-dark">{card.answer}</p>
                    <p className="mt-1.5 text-sm text-ink-soft">
                      You picked <span className="line-through">{picks.join(", ")}</span>
                      {mine.at(-1)!.correct && ", then got it right"}
                    </p>
                    <p className="text-sm text-ink-soft">{card.source}</p>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-ink-soft">These come back in your next daily runs.</p>
          </section>
        )}
        {missed.length === 0 && reviews.length > 0 && <p className="mt-7 text-lg">Nothing missed.</p>}
      </main>

      <div className="fixed inset-x-0 bottom-0 border-t-2 border-rule bg-white px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto flex max-w-2xl gap-3">
          <Key
            onClick={() => {
              primeSound();
              onPlayAgain();
            }}
            className="flex-1"
          >
            Run again
          </Key>
          <KeyLink look="plain" to={doneTo}>
            Done
          </KeyLink>
        </div>
      </div>
    </div>
  );
}

function Earned({ saved: { run, home } }: { saved: SavedRun }) {
  const total = run.answerCoins + run.trackCoins + run.bonusCoins;
  const shown = useCountUp(total);
  const parts = [
    ["Right answers", run.answerCoins],
    ["Picked up on the road", run.trackCoins],
    ["Bonus for finishing or reaching your goal", run.bonusCoins],
  ] as const;
  const { today, dailyGoal, streak } = home;
  return (
    <>
      <section className="mt-7" aria-label="Coins earned">
        <p className="flex items-center gap-3">
          <CoinIcon className="size-11" />
          <span className="shout text-5xl tabular-nums" aria-label={`${total} coins earned`}>
            +{shown}
          </span>
        </p>
        <ul className="mt-3">
          {parts.map(
            ([label, coins]) =>
              coins > 0 && (
                <li key={label} className="flex justify-between gap-4 py-0.5">
                  <span>{label}</span>
                  <span className="font-bold tabular-nums">{coins}</span>
                </li>
              ),
          )}
        </ul>
      </section>
      <section className="mt-7" aria-label="Today">
        <h2 className="text-xl font-black">
          {today.goalMet
            ? `Goal reached. ${streak.count}-day streak`
            : `${dailyGoal - today.answered} more ${dailyGoal - today.answered === 1 ? "answer" : "answers"} to reach today's goal`}
        </h2>
        <Week days={home.week} today={today.day} progress={Math.min(1, today.answered / dailyGoal)} />
      </section>
    </>
  );
}

function useCountUp(target: number): number {
  const [value, setValue] = useState(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? target : 0,
  );
  useEffect(() => {
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / 900);
      setValue(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return value;
}
