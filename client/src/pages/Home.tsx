import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DemoNote } from "../components/DemoNote";
import { LoadState } from "../components/LoadState";
import { ErrorLine, Key, Tabs } from "../components/ui";
import { CoinIcon } from "../components/CoinIcon";
import { Quietly } from "../components/ErrorBoundary";
import { Week } from "../components/Week";
import { useAuth } from "../context/AuthContext";
import { primeSound } from "../game/sound";
import { api, errorMessage } from "../lib/api";
import { countdown, localDay } from "../lib/days";
import { RUNS_SAVED } from "../lib/pendingRuns";
import { useLoad } from "../lib/useLoad";
import type { Course, Home as HomeData } from "../types";

const Showcase = lazy(() => import("../game/Showcase"));

const SKIES: Record<string, string> = { desk: "#a9dffc", night: "#33257f", studio: "#ffc98a" };

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** Why today's run is worth it, from what is waiting. */
function reason({ cards, today }: HomeData): string {
  if (cards.due > 0) return `${plural(cards.due, "card is", "cards are")} due`;
  if (cards.weak > 0) return `${plural(cards.weak, "card needs", "cards need")} another go`;
  if (cards.new > 0) return `${plural(cards.new, "new card")} to learn`;
  return today.goalMet ? "All caught up. Run for practice" : "Nothing due. A run keeps it that way";
}

function streakLine({ streak, today }: HomeData): string {
  if (streak.count === 0) return "Reach today's goal to start a streak.";
  if (today.goalMet) return "Done for today. Your streak is safe.";
  if (streak.atRisk) return "You missed yesterday, and that's forgiven. Run today to keep the streak.";
  return "Reach today's goal to add a day.";
}

export function Home() {
  const navigate = useNavigate();
  const { notice, logout, isGuest } = useAuth();
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { data: home, setData, error, retry } = useLoad(
    useCallback(() => api.get<HomeData>(`/me?day=${localDay()}`), []),
    "home",
  );

  // The app can stay open for days, so look again whenever it comes back.
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) retry();
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(RUNS_SAVED, refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(RUNS_SAVED, refresh);
    };
  }, [retry]);

  if (home === null) return <LoadState error={error} onRetry={retry} />;

  async function addDemo() {
    setAdding(true);
    setProblem(null);
    try {
      await api.post<Course>("/courses/demo");
      retry();
    } catch (err) {
      setProblem(errorMessage(err));
    } finally {
      setAdding(false);
    }
  }

  async function setGoal(dailyGoal: number) {
    const before = home;
    setData((h) => h && { ...h, dailyGoal });
    setProblem(null);
    try {
      await api.patch("/me", { dailyGoal, day: localDay() });
      retry(); // a lower goal may already be reached
    } catch (err) {
      setData(before);
      setProblem(errorMessage(err));
    }
  }

  const { today, streak, dailyGoal } = home;
  const empty = home.cards.total === 0;
  return (
    <div className="min-h-svh bg-white pb-36">
      <div
        className="relative h-[46svh] max-h-[30rem] min-h-72 overflow-hidden"
        style={{ background: SKIES[home.world] }}
      >
        <Quietly>
          <Suspense>
            <Showcase character={home.character} world={home.world} />
          </Suspense>
        </Quietly>
        <div className="absolute inset-x-0 top-0 mx-auto flex max-w-2xl items-start justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))]">
          <h1 className="shout outlined text-4xl">
            Study
            <br />
            Runner
          </h1>
          <Link to="/locker" className="flex min-h-11 items-center gap-1.5 rounded-full bg-ink pr-4 pl-2.5 text-lg font-black text-white tabular-nums" aria-label={`${home.coins} coins. Open the locker`}>
            <CoinIcon />
            {home.coins}
          </Link>
        </div>
      </div>

      <main className="mx-auto max-w-2xl px-5">
        <div className="relative -mt-9">
          {empty ? (
            <Key onClick={addDemo} disabled={adding} className="min-h-20 w-full text-2xl">
              {adding ? "Adding the demo course" : "Try the demo course"}
            </Key>
          ) : (
            <Key
              onClick={() => {
                primeSound();
                navigate("/run");
              }}
              className="min-h-22 w-full flex-col gap-0.5!"
            >
              <span className="shout text-4xl">Run</span>
              <span className="text-base font-bold">{reason(home)}</span>
            </Key>
          )}
        </div>
        {empty && (
          <p className="mt-5 text-lg">
            Every run is made of your flashcards.{" "}
            <Link to="/courses" className="font-bold text-blue-dark underline underline-offset-4">
              Add your own course
            </Link>{" "}
            or start with 50 ready-made cards.
          </p>
        )}
        {notice && (
          <p role="status" className="mt-5 font-bold text-mat-dark">
            {notice}
          </p>
        )}
        <ErrorLine>{problem}</ErrorLine>
        {isGuest && <DemoNote />}

        <section className="mt-8" aria-label="Streak">
          <div className="flex items-baseline justify-between">
            <h2 className="shout text-3xl">{streak.count === 0 ? "No streak yet" : `${streak.count}-day streak`}</h2>
            <p className="font-bold tabular-nums">
              {Math.min(today.answered, dailyGoal)} of {dailyGoal} today
            </p>
          </div>
          <Week days={home.week} today={today.day} progress={Math.min(1, today.answered / dailyGoal)} />
          <p className="mt-3 text-ink-soft">{streakLine(home)}</p>
        </section>

        {home.exams.length > 0 && (
          <section className="mt-8">
            <h2 className="text-xl font-black">Coming up</h2>
            <ul className="rows mt-2">
              {home.exams.map((exam) => (
                <li key={exam.id}>
                  <Link to={`/run/exam/${exam.id}`} className="flex min-h-16 items-center justify-between gap-4 py-2">
                    <span className="min-w-0">
                      <span className="block truncate text-lg font-bold">{exam.name}</span>
                      <span className="block truncate text-ink-soft">{exam.course}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="shout block text-2xl">{countdown(exam.date, today.day)}</span>
                      <span className="font-bold text-blue-dark">Exam run</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t-2 border-rule pt-4">
          <label className="flex items-center gap-3 font-bold">
            Daily goal
            <select value={dailyGoal} onChange={(e) => setGoal(Number(e.target.value))} className="field w-auto! py-1!">
              {[5, 10, 20, 30].map((n) => (
                <option key={n} value={n}>
                  {n} answers
                </option>
              ))}
            </select>
          </label>
          <button onClick={logout} className="min-h-11 font-bold text-ink-soft underline underline-offset-4">
            {isGuest ? "Leave demo" : "Log out"}
          </button>
        </section>
      </main>
      <Tabs />
    </div>
  );
}
