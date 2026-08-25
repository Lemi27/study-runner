import { useEffect, useRef, useState } from "react";

const CANVAS_WIDTH = 300;
const CANVAS_HEIGHT = 500;
const LANE_COUNT = 3;
const LANE_WIDTH = CANVAS_WIDTH / LANE_COUNT;
const PLAYER_SIZE = 30;
const PLAYER_Y = CANVAS_HEIGHT - 60;
const OBSTACLE_SIZE = 30;
const OBSTACLE_SPEED = 200; // px per second
const SWIPE_THRESHOLD = 40; // px

type Obstacle = {
  id: number;
  lane: number;
  y: number;
};

type GameRefs = {
  currentLane: { current: number };
  obstacles: { current: Obstacle[] };
  nextObstacleId: { current: number };
  lastSpawnTime: { current: number };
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

export function Runner() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<number | null>(null);
  const lastTimestampRef = useRef<number | null>(null);
  const gameOverRef = useRef(false);
  const [isGameOver, setIsGameOver] = useState(false);

  const [refs] = useState<GameRefs>(() => ({
    currentLane: { current: 1 },
    obstacles: { current: [] },
    nextObstacleId: { current: 0 },
    lastSpawnTime: { current: 0 },
  }));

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

      update(deltaSeconds, timestamp, refs);

      if (checkCollision(refs.currentLane.current, refs.obstacles.current)) {
        gameOverRef.current = true;
        setIsGameOver(true);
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
  }, [refs]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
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
      <canvas
        ref={canvasRef}
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
        className="rounded border border-gray-300"
      />
      {isGameOver && <p className="text-lg font-semibold">Game Over</p>}
      <p className="text-xs text-gray-400">
        Arrow keys / A-D to change lanes, or swipe on mobile.
      </p>
    </div>
  );
}
