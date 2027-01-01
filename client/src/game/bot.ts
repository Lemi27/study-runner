import type { Game } from "./game";
import { AIR_TIME } from "./track";

/**
 * Plays by following the marked safe path with the moves a person has. Tests
 * use it to prove that every stretch can be survived.
 */
export function steer(game: Game) {
  if (game.phase !== "running") return;
  const next = game.safePath.find((s) => s.at + 1.2 > game.distance);
  if (next === undefined) return;

  if (game.lane !== next.lane) {
    // Don't cut across an obstacle that still fills the neighbouring lane.
    const blocked = game.obstacles.some(
      (o) =>
        o.lane === next.lane &&
        o.at < next.at &&
        o.at + o.length + 0.4 > game.distance &&
        o.at - 0.4 < game.distance + game.speed * 0.15,
    );
    if (!blocked) game.move(next.lane < game.lane ? "left" : "right");
  }
  const until = (next.at - game.distance) / Math.max(game.speed, 1);
  if (next.kind === "low" && game.grounded && until < AIR_TIME * 0.38 && until > 0) {
    game.move("jump");
  }
  if (next.kind === "bar" && game.slide === 0 && until < 0.2 && until > -0.02) {
    game.move("slide");
  }
}
