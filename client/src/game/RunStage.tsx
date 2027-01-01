import { useCallback, useEffect, useRef, useState } from "react";
import { CoinIcon } from "../components/CoinIcon";
import { steer } from "./bot";
import { Game, MAX_LIVES, type GameEvent, type Move } from "./game";
import { listenForSwipes, moveForKey } from "./input";
import { QuestionPanel } from "./QuestionPanel";
import type { Card, Lender } from "./questions";
import type { Review } from "./deck";
import { Sound } from "./sound";
import type { CharacterId } from "./view/character";
import { FrameWatch, savedQuality, type Quality } from "./view/quality";
import { GameView } from "./view/view";
import type { WorldId } from "./view/worlds";

export type RunResult = {
  finished: boolean;
  reviews: Review[];
  coins: number;
  seconds: number;
};

type RunStageProps = {
  cards: Card[];
  /** Cards that may lend their answers as wrong options, nearest first. */
  pool: Lender[];
  world: WorldId;
  character: CharacterId;
  /** A demo visitor's first run: a question after five seconds. */
  quickStart?: boolean;
  /** Ask the cards as listed instead of shuffling. */
  inOrder?: boolean;
  /** Called once, when the run ends or the player stops after answering. */
  onEnd: (result: RunResult) => void;
  /** Called after each answer, and when the app is hidden, with the run so far. */
  onProgress: (soFar: RunResult) => void;
  /** Called when the page itself closes, perhaps for good. */
  onClose: () => void;
  /** Called when the player leaves before answering anything. */
  onQuit: () => void;
};

type Hud = {
  phase: Game["phase"];
  lives: number;
  coins: number;
  asked: number;
  total: number;
  count: number;
  hint: Move | null;
  /** Show all the controls: a new player's first stretch. */
  controls: boolean;
};

const HINT_KEY = "runsPlayed";
const HINTS: Record<Move, [symbol: string, touch: string, keys: string]> = {
  left: ["←", "Swipe left", "Press ←"],
  right: ["→", "Swipe right", "Press →"],
  jump: ["↑", "Swipe up to jump", "Press ↑ to jump"],
  slide: ["↓", "Swipe down to slide", "Press ↓ to slide"],
};

function runsPlayed(): number {
  try {
    return Number(localStorage.getItem(HINT_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** What a new player should do next, shown just before they need to. */
function nextHint(game: Game): Move | null {
  if (game.phase !== "running" || game.level > 1) return null;
  const next = game.safePath.find((s) => s.at > game.distance + 1);
  if (!next || (next.at - game.distance) / Math.max(game.speed, 6) > 1.5) return null;
  if (next.lane !== game.lane) {
    const inTheWay = game.obstacles.some((o) => o.at === next.at && o.lane === game.lane);
    return inTheWay ? (next.lane < game.lane ? "left" : "right") : null;
  }
  if (next.kind === "low") return "jump";
  if (next.kind === "bar") return "slide";
  return null;
}

function readHud(game: Game, hints: boolean): Hud {
  const { asked, total } = game.deck.progress;
  return {
    phase: game.phase,
    lives: game.lives,
    coins: game.coinsCollected,
    asked,
    total,
    count: game.phase === "countdown" ? Math.ceil(game.countdown / 0.7) : 0,
    hint: hints ? nextHint(game) : null,
    controls: hints && game.level === 0 && game.phase === "running",
  };
}

function soFar(game: Game): RunResult {
  return {
    finished: game.phase === "finished",
    reviews: [...game.deck.reviews],
    coins: game.coinsCollected,
    seconds: Math.round(game.runTime),
  };
}

const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

/** One run, full screen: the 3D world, the dashboard over it, and questions. */
export function RunStage({ cards, pool, world, character, quickStart = false, inOrder, onEnd, onProgress, onClose, onQuit }: RunStageProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [game] = useState(() => new Game({ cards, pool, random: Math.random, quickStart, inOrder }));
  const [sound] = useState(() => new Sound());
  const [quality, setQuality] = useState<Quality>(savedQuality);
  const [hints] = useState(() => quickStart || runsPlayed() < 2);
  const [hud, setHud] = useState(() => readHud(game, hints));
  const [muted, setMuted] = useState(sound.muted);
  const [paused, setPaused] = useState(false);
  const [resuming, setResuming] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const live = useRef({ paused: false, focus: null as number | null });
  const [watch] = useState(() => new FrameWatch());
  const callbacks = useRef({ onEnd, onProgress, onClose });

  useEffect(() => {
    callbacks.current = { onEnd, onProgress, onClose };
  }, [onEnd, onProgress, onClose]);
  useEffect(() => {
    live.current = { paused: paused || resuming > 0, focus };
  }, [paused, resuming, focus]);

  const pause = useCallback(() => {
    if (game.ended) return;
    if (game.deck.reviews.length > 0) callbacks.current.onProgress(soFar(game));
    setResuming(0);
    setPaused(true);
    sound.pause();
  }, [game, sound]);

  // Answers already given still count as studying, so they are kept.
  function stop() {
    if (game.deck.reviews.length === 0) return onQuit();
    onEnd(soFar(game));
  }

  const resume = useCallback(() => {
    sound.unlock();
    setPaused(false);
    // Only a moving run needs a run-up; a question can just come back.
    setResuming(game.phase === "running" ? 3 : 0);
    if (game.phase !== "running") sound.startMusic();
  }, [game, sound]);

  useEffect(() => {
    if (resuming === 0) return;
    sound.play("tick");
    const timer = window.setTimeout(() => {
      if (resuming === 1) sound.startMusic();
      setResuming(resuming - 1);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [resuming, sound]);

  const answer = useCallback(
    (lane: number) => {
      sound.unlock();
      game.answer(lane);
      setFocus(null);
    },
    [game, sound],
  );
  const carryOn = useCallback(() => {
    sound.unlock();
    game.carryOn();
  }, [game, sound]);

  // Drawing. Starts again with a lighter scene if frames come too slowly; the
  // game itself carries on untouched.
  useEffect(() => {
    const host = stage.current!;
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full";
    host.prepend(canvas);

    let view: GameView;
    try {
      view = new GameView(canvas, { world, character, quality });
    } catch (err) {
      console.error(err);
      canvas.remove();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFailed(true);
      return;
    }
    // Resizing clears the canvas, and nothing else redraws it during a pause.
    const fit = () => {
      view.resize(host.clientWidth, host.clientHeight);
      view.render(game, 0);
    };
    const resize = new ResizeObserver(fit);
    resize.observe(host);
    fit();
    // The phone can take the graphics away, usually while the app is hidden.
    canvas.addEventListener("webglcontextlost", pause);
    canvas.addEventListener("webglcontextrestored", fit);

    let frame = 0;
    let last = performance.now();
    let shown = "";
    let endedFor = 0;
    let sent = false;
    let answers = game.deck.reviews.length;
    let change: Quality | null = null;

    function loop(now: number) {
      frame = requestAnimationFrame(loop);
      const elapsed = Math.max(0, (now - last) / 1000);
      last = now;
      if (live.current.paused) return;
      const dt = Math.min(elapsed, 0.1);

      if (import.meta.env.DEV && (window as { autopilot?: boolean }).autopilot) steer(game);
      game.advance(dt);
      const events = game.takeEvents();
      for (const event of events) sound.play(event.type);
      soundscape(sound, game, events);
      view.focus = live.current.focus;
      view.react(events, game);
      view.render(game, dt);

      if (game.deck.reviews.length > answers) {
        answers = game.deck.reviews.length;
        callbacks.current.onProgress(soFar(game));
      }

      const hud = readHud(game, hints);
      const key = JSON.stringify(hud);
      if (key !== shown) {
        shown = key;
        setHud(hud);
      }
      if (game.ended && !sent) {
        endedFor += dt;
        // A moment to see the win, or the fall.
        if (endedFor > (game.phase === "finished" ? 2.6 : 1.3)) {
          sent = true;
          try {
            localStorage.setItem(HINT_KEY, String(runsPlayed() + 1));
          } catch {
            // The hints will simply show again.
          }
          callbacks.current.onEnd(soFar(game));
        }
      }
      // Rebuilding the picture takes a moment, so it waits for a question.
      if (change === null) change = watch.frame(elapsed, quality);
      else if (game.phase === "question") setQuality(change);
    }
    frame = requestAnimationFrame(loop);
    if (import.meta.env.DEV) Object.assign(window, { run: { game, view } });

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost", pause);
      canvas.removeEventListener("webglcontextrestored", fit);
      view.dispose();
      canvas.remove();
    };
  }, [game, sound, watch, pause, world, character, quality, hints]);

  useEffect(() => {
    sound.unlock();
    sound.startMusic();
    return () => sound.dispose();
  }, [sound]);

  useEffect(() => {
    let closing = false;
    const onHide = () => {
      // Browsers report "hidden" again after a page closes.
      if (document.hidden && !closing) pause();
      if (!document.hidden) closing = false;
    };
    document.addEventListener("visibilitychange", onHide);
    const onLeave = () => {
      pause();
      closing = true;
      callbacks.current.onClose();
    };
    window.addEventListener("pagehide", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onLeave);
    };
  }, [pause]);

  // Keep the screen lit while the player reads. Not every browser can.
  useEffect(() => {
    let lock: { release(): Promise<void> } | null = null;
    let gone = false;
    if (!paused) {
      navigator.wakeLock?.request("screen").then(
        (held) => {
          if (gone) void held.release();
          else lock = held;
        },
        () => {},
      );
    }
    return () => {
      gone = true;
      void lock?.release().catch(() => {});
    };
  }, [paused]);

  useEffect(() => {
    const host = stage.current!;
    const wake = () => {
      sound.unlock();
      if (!live.current.paused) sound.startMusic();
    };
    // iPhones count a tap when the finger lifts, not when it lands.
    const taps = ["pointerdown", "pointerup", "touchend"] as const;
    for (const tap of taps) host.addEventListener(tap, wake);
    const stop = listenForSwipes(host, (move) => {
      if (!live.current.paused) game.move(move);
    });
    return () => {
      for (const tap of taps) host.removeEventListener(tap, wake);
      stop();
    };
  }, [game, sound]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      sound.unlock();
      if (e.code === "Escape" || e.code === "KeyP") {
        e.preventDefault();
        if (paused) resume();
        else pause();
        return;
      }
      if (paused || resuming > 0) return;
      sound.startMusic();
      if (game.phase === "question") {
        const doors = game.gate!.options.length;
        const digit = ["Digit1", "Digit2", "Digit3"].indexOf(e.code);
        if (digit >= 0 && digit < doors) answer(digit);
        const move = moveForKey(e);
        if (move === "left") setFocus((f) => Math.max(0, (f ?? 1) - 1));
        else if (move === "right") setFocus((f) => Math.min(doors - 1, f === null ? doors - 1 : f + 1));
        else if ((e.code === "Enter" || e.code === "Space") && focus !== null) answer(focus);
        else return;
        e.preventDefault();
        return;
      }
      if (game.phase === "missed") {
        if (e.code === "Enter" || e.code === "Space") {
          e.preventDefault();
          if (!e.repeat) carryOn();
        }
        return;
      }
      const move = moveForKey(e);
      if (move === null) return;
      e.preventDefault();
      if (!e.repeat) game.move(move);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [game, sound, paused, resuming, focus, pause, resume, answer, carryOn]);

  if (failed) {
    return (
      <div className="p-8">
        <p className="text-xl font-bold">This browser can't draw the 3D world.</p>
        <p className="mt-2">Turn on hardware acceleration, or try another browser.</p>
        <button onClick={onQuit} className="key mt-6 bg-sun px-6 py-3 font-black">
          Go back
        </button>
      </div>
    );
  }

  const asking = (hud.phase === "question" || hud.phase === "missed") && !paused;
  return (
    <div ref={stage} className="game-stage" data-phase={hud.phase}>
      <div className="pointer-events-none absolute inset-x-0 top-0 p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <Lives count={hud.lives} />
          <span className="flex h-10 items-center gap-1.5 rounded-full bg-ink/85 pr-3.5 pl-2 text-lg font-black text-white tabular-nums">
            <CoinIcon />
            {hud.coins}
          </span>
          <span className="ml-auto" />
          <RoundButton
            label={muted ? "Turn sound on" : "Turn sound off"}
            onClick={() => {
              sound.unlock();
              sound.setMuted(!muted);
              setMuted(!muted);
            }}
          >
            <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none" />
            {muted ? <path d="m17 9 5 6m0-6-5 6" /> : <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" />}
          </RoundButton>
          <RoundButton label="Pause" onClick={pause}>
            <path d="M8 5v14M16 5v14" strokeWidth={4} />
          </RoundButton>
        </div>
        <Progress asked={hud.asked} total={hud.total} />
      </div>

      {hud.hint !== null && <Hint move={hud.hint} />}
      {hud.controls && !paused && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Controls />
        </div>
      )}
      {hud.phase === "countdown" && !paused && <BigCount n={hud.count} />}
      {resuming > 0 && <BigCount n={resuming} />}
      {hud.phase === "finished" && (
        <p className="shout outlined pop absolute inset-x-0 top-[22%] text-center text-6xl">Finished!</p>
      )}
      {hud.phase === "over" && (
        <p className="shout outlined pop absolute inset-x-0 top-[22%] text-center text-6xl">Out of lives</p>
      )}

      {asking && game.gate !== null && (
        <QuestionPanel
          key={hud.asked + hud.phase}
          gate={game.gate}
          missed={hud.phase === "missed"}
          lives={hud.lives}
          focus={focus}
          onAnswer={answer}
          onCarryOn={carryOn}
        />
      )}

      {paused && (
        <div data-panel className="absolute inset-0 grid place-items-center bg-ink/70 p-6">
          <div className="w-full max-w-xs text-center">
            <p className="shout outlined text-6xl">Paused</p>
            <button onClick={resume} autoFocus className="key mt-8 w-full bg-sun py-4 text-xl font-black [--edge:var(--color-sun-dark)]">
              Keep running
            </button>
            <div className="mt-7">
              <Controls />
            </div>
            <button onClick={stop} className="mt-3 p-3 font-bold text-white underline underline-offset-4">
              {hud.asked > 0 ? "End run and save answers" : "Leave run"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function soundscape(sound: Sound, game: Game, events: GameEvent[]) {
  for (const { type } of events) {
    if (type === "gate") sound.calm(true);
    if (type === "go") {
      sound.calm(false);
      sound.tempo = 126 + Math.min(11, game.level) * 3;
    }
    if (type === "finished" || type === "over") sound.stopMusic();
  }
}

function Lives({ count }: { count: number }) {
  return (
    <span className="flex h-10 items-center gap-1 rounded-full bg-ink/85 px-2.5" role="img" aria-label={`${count} lives left`}>
      {Array.from({ length: MAX_LIVES }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24" className={`size-6 transition-transform duration-300 ${i < count ? "" : "scale-75"}`}>
          <path
            d="M12 21C5 15.5 2 12 2 8a5 5 0 0 1 10-1.5A5 5 0 0 1 22 8c0 4-3 7.5-10 13z"
            fill={i < count ? "#ff4d6d" : "#58608c"}
          />
        </svg>
      ))}
    </span>
  );
}

function RoundButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="pointer-events-auto grid size-11 place-items-center rounded-full bg-ink/85 text-white"
    >
      <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
        {children}
      </svg>
    </button>
  );
}

function Progress({ asked, total }: { asked: number; total: number }) {
  return (
    <div className="mx-auto mt-2.5 flex max-w-3xl gap-1" role="img" aria-label={`${asked} of ${total} questions done`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`h-2 flex-1 rounded-full ${i < asked ? "bg-sun" : "bg-ink/35"}`} />
      ))}
    </div>
  );
}

function Hint({ move }: { move: Move }) {
  const [symbol, touch, keys] = HINTS[move];
  return (
    <div key={move} className="pop pointer-events-none absolute inset-x-0 top-[24%] text-center">
      <p className="outlined nudge text-8xl leading-none font-black">{symbol}</p>
      <p className="mx-auto mt-3 w-fit rounded-full bg-ink px-5 py-2 text-xl font-black text-white">
        {isTouch() ? touch : keys}
      </p>
    </div>
  );
}

/** Every control, for the device in hand. */
function Controls() {
  const touch = isTouch();
  const moves: [keys: string[], does: string][] = [
    [["←", "→"], "Move"],
    [["↑"], "Jump"],
    [["↓"], "Slide"],
  ];
  return (
    <div className="mx-auto w-fit rounded-2xl bg-ink px-4 py-2.5 text-center text-white">
      <p className="text-sm font-bold">{touch ? "Swipe anywhere" : "Use the arrow keys, or W A S D"}</p>
      <ul className="mt-1.5 flex justify-center gap-5">
        {moves.map(([keys, does]) => (
          <li key={does} className="flex items-center gap-1.5 font-bold">
            {keys.map((key) => (
              <span
                key={key}
                className={touch ? "text-2xl leading-none font-black" : "grid size-7 place-items-center rounded-md bg-white font-black text-ink"}
              >
                {key}
              </span>
            ))}
            {does}
          </li>
        ))}
      </ul>
    </div>
  );
}

function BigCount({ n }: { n: number }) {
  return (
    <p key={n} aria-live="assertive" className="shout outlined pop pointer-events-none absolute inset-x-0 top-[26%] text-center text-[9rem]">
      {n}
    </p>
  );
}
