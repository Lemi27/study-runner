import { useEffect, useRef, useState } from "react";
import type { Flashcard } from "../types";

const CANVAS_WIDTH = 300;
const CANVAS_HEIGHT = 500;
const LANE_COUNT = 3;
const LANE_WIDTH = CANVAS_WIDTH / LANE_COUNT;
const PLAYER_SIZE = 30;
const PLAYER_Y = CANVAS_HEIGHT - 60;
const OBSTACLE_SIZE = 30;
const OBSTACLE_SPEED = 200; // px per second
const SWIPE_THRESHOLD = 40; // px
const GATE_DISTANCE_INTERVAL = 800; // "distance" px between study gates

type Obstacle = {
  id: number;
  lane: number;
  y: number;
};

type Question = {
  flashcard: Flashcard;
  options: string[];
};

type GameRefs = {
  currentLane: { current: number };
  obstacles: { current: Obstacle[] };
  nextObstacleId: { current: number };
  lastSpawnTime: { current: number };
  distance: { current: number };
  lastGateDistance: { current: number };
  askedFlashcardIds: { current: Set<string> };
};

function laneCenterX(lane: number): number {
  return lane * LANE_WIDTH + LANE_WIDTH / 2;
}

function moveLane(refs: GameRefs, direction: -1 | 1) {
  refs.currentLane.current = Math.min(
    LANE_COUNT - 1,
    Math.max(0, refs.currentLane.current + direction),
  );
}

function draw(
  ctx: CanvasRenderingContext2D,
  currentLane: number,
  obstacles: Obstacle[],
) {
  ctx.strokeStyle = "#e5e7eb";
  for (let i = 1; i < LANE_COUNT; i++) {
    ctx.beginPath();
    ctx.moveTo(i * LANE_WIDTH, 0);
    ctx.lineTo(i * LANE_WIDTH, CANVAS_HEIGHT);
    ctx.stroke();
  }

  ctx.fillStyle = "#111827";
  const playerX = laneCenterX(currentLane);
  ctx.fillRect(
    playerX - PLAYER_SIZE / 2,
    PLAYER_Y - PLAYER_SIZE / 2,
    PLAYER_SIZE,
    PLAYER_SIZE,
  );

  ctx.fillStyle = "#dc2626";
  for (const obstacle of obstacles) {
    const x = laneCenterX(obstacle.lane);
    ctx.fillRect(
      x - OBSTACLE_SIZE / 2,
      obstacle.y - OBSTACLE_SIZE / 2,
      OBSTACLE_SIZE,
      OBSTACLE_SIZE,
    );
  }
}

// Spawns new obstacles over time and advances existing ones down the canvas.
// Mutates refs.obstacles.current in place; does not check for collisions.
function update(deltaSeconds: number, timestamp: number, refs: GameRefs) {
  if (timestamp - refs.lastSpawnTime.current >= 1000) {
    const obstacle: Obstacle = {
      id: refs.nextObstacleId.current,
      lane: Math.floor(Math.random() * LANE_COUNT),
      y: 0,
    };

    refs.obstacles.current.push(obstacle);
    refs.lastSpawnTime.current = timestamp;
    refs.nextObstacleId.current++;
  }
  refs.obstacles.current.forEach((obstacle) => {
    obstacle.y += OBSTACLE_SPEED * deltaSeconds;
  });

  refs.obstacles.current = refs.obstacles.current.filter(
    (obstacle) => obstacle.y <= CANVAS_HEIGHT,
  );

  refs.distance.current += OBSTACLE_SPEED * deltaSeconds;
}

function checkCollision(currentLane: number, obstacles: Obstacle[]): boolean {
  if (
    obstacles.some(
      (obstacle) =>
        obstacle.lane === currentLane &&
        Math.abs(obstacle.y - PLAYER_Y) <= 0.5 * (PLAYER_SIZE + OBSTACLE_SIZE),
    )
  ) {
    return true;
  }

  return false;
}

// Decides whether a study gate should fire and, if so, which flashcard to
// test. Returns null when no gate should fire yet.
function maybeTriggerGate(
  refs: GameRefs,
  flashcards: Flashcard[],
): Flashcard | null {
  if (
    refs.distance.current - refs.lastGateDistance.current >=
    GATE_DISTANCE_INTERVAL
  ) {
    refs.lastGateDistance.current = refs.distance.current;
    const flashcard = flashcards.find(
      (flashcard) => !refs.askedFlashcardIds.current.has(flashcard.id),
    );
    if (flashcard !== undefined) {
      refs.askedFlashcardIds.current.add(flashcard.id);
      return flashcard;
    } else {
      refs.askedFlashcardIds.current.clear();
      const flashcard = flashcards.find(
        (flashcard) => !refs.askedFlashcardIds.current.has(flashcard.id),
      );
      if (flashcard !== undefined) {
        refs.askedFlashcardIds.current.add(flashcard.id);
        return flashcard;
      }
    }
  }
  return null;
}

function generateOptions(
  correct: Flashcard,
  flashcards: Flashcard[],
): string[] {
  const others = flashcards.filter((flashcard) => flashcard.id !== correct.id);
  const distractors = others.slice(0, 3).map((flashcard) => flashcard.answer);
  const options = [correct.answer, ...distractors];
  options.sort(() => Math.random() - 0.5);
  return options;
}

type RunnerProps = {
  flashcards: Flashcard[];
  onGameOver: (correctAnswers: number, totalQuestions: number) => void;
};

export function Runner({ flashcards, onGameOver }: RunnerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<number | null>(null);
  const lastTimestampRef = useRef<number | null>(null);
  const gameOverRef = useRef(false);
  const isPausedRef = useRef(false);
  const correctAnswersRef = useRef(0);
  const totalQuestionsRef = useRef(0);
  const [question, setQuestion] = useState<Question | null>(null);

  const onGameOverRef = useRef(onGameOver);
  useEffect(() => {
    onGameOverRef.current = onGameOver;
  }, [onGameOver]);

  const [refs] = useState<GameRefs>(() => ({
    currentLane: { current: 1 },
    obstacles: { current: [] },
    nextObstacleId: { current: 0 },
    lastSpawnTime: { current: 0 },
    distance: { current: 0 },
    lastGateDistance: { current: 0 },
    askedFlashcardIds: { current: new Set<string>() },
  }));

  function handleAnswer(selected: string) {
    if (question === null) return;

    totalQuestionsRef.current++;
    if (selected === question.flashcard.answer) {
      correctAnswersRef.current++;
      setQuestion(null);
      isPausedRef.current = false;
    } else {
      gameOverRef.current = true;
      setQuestion(null);
      onGameOver(correctAnswersRef.current, totalQuestionsRef.current);
    }
  }

  useEffect(() => {
    function gameLoop(timestamp: number) {
      const canvas = canvasRef.current;
      if (canvas === null) return;
      const ctx = canvas.getContext("2d");
      if (ctx === null) return;

      if (lastTimestampRef.current === null) {
        lastTimestampRef.current = timestamp;
      }
      const deltaSeconds = (timestamp - lastTimestampRef.current) / 1000;
      lastTimestampRef.current = timestamp;

      ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

      if (!isPausedRef.current) {
        update(deltaSeconds, timestamp, refs);

        if (checkCollision(refs.currentLane.current, refs.obstacles.current)) {
          gameOverRef.current = true;
          onGameOverRef.current(correctAnswersRef.current, totalQuestionsRef.current);
        } else {
          const triggeredFlashcard = maybeTriggerGate(refs, flashcards);
          if (triggeredFlashcard !== null) {
            isPausedRef.current = true;
            setQuestion({
              flashcard: triggeredFlashcard,
              options: generateOptions(triggeredFlashcard, flashcards),
            });
          }
        }
      }

      draw(ctx, refs.currentLane.current, refs.obstacles.current);

      if (!gameOverRef.current) {
        frameRef.current = requestAnimationFrame(gameLoop);
      }
    }

    frameRef.current = requestAnimationFrame(gameLoop);
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [refs, flashcards]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (isPausedRef.current || gameOverRef.current) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        moveLane(refs, -1);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        moveLane(refs, 1);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [refs]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas === null) return;

    let touchStartX = 0;
    function handleTouchStart(e: TouchEvent) {
      touchStartX = e.touches[0].clientX;
    }
    function handleTouchEnd(e: TouchEvent) {
      if (isPausedRef.current || gameOverRef.current) return;
      const deltaX = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(deltaX) < SWIPE_THRESHOLD) return;
      moveLane(refs, deltaX < 0 ? -1 : 1);
    }

    canvas.addEventListener("touchstart", handleTouchStart);
    canvas.addEventListener("touchend", handleTouchEnd);
    return () => {
      canvas.removeEventListener("touchstart", handleTouchStart);
      canvas.removeEventListener("touchend", handleTouchEnd);
    };
  }, [refs]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          className="rounded border border-gray-300"
        />
        {question !== null && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/95 p-4 text-center">
            <p className="font-medium">{question.flashcard.question}</p>
            <div className="flex w-full max-w-50 flex-col gap-2">
              {question.options.map((option, index) => (
                <button
                  key={index}
                  onClick={() => handleAnswer(option)}
                  className="rounded border border-gray-300 px-3 py-2 hover:bg-gray-100"
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <p className="text-xs text-gray-400">
        Arrow keys / A-D to change lanes, or swipe on mobile.
      </p>
    </div>
  );
}
