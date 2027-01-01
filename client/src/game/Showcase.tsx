import { useEffect, useRef } from "react";
import type { CharacterId } from "./view/character";
import { savedQuality } from "./view/quality";
import { GameView } from "./view/view";
import type { WorldId } from "./view/worlds";

type ShowcaseProps = { character: string; world: string };

/** A small live picture of the chosen runner in the chosen world. */
export default function Showcase({ character, world }: ShowcaseProps) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = host.current!;
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 h-full w-full";
    box.append(canvas);
    let view: GameView;
    try {
      view = new GameView(canvas, {
        world: world as WorldId,
        character: character as CharacterId,
        quality: savedQuality() === "high" ? "medium" : "low",
        showcase: true,
      });
    } catch {
      // No 3D here. The page works without its picture.
      canvas.remove();
      return;
    }
    const resize = new ResizeObserver(() => view.resize(box.clientWidth, box.clientHeight));
    resize.observe(box);
    view.resize(box.clientWidth, box.clientHeight);

    // Scrolled out of sight, there's nothing to draw for.
    let visible = true;
    const sight = new IntersectionObserver((entries) => (visible = entries.at(-1)!.isIntersecting));
    sight.observe(box);

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let last = performance.now();
    let drawn = 0;
    function loop(now: number) {
      if (!still || drawn < 3) frame = requestAnimationFrame(loop);
      // Thirty frames a second is plenty here, and kinder to the battery.
      if (!visible || now - last < 30) return;
      view.showcase(Math.min(0.1, (now - last) / 1000));
      last = now;
      drawn++;
    }
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      sight.disconnect();
      view.dispose();
      canvas.remove();
    };
  }, [character, world]);

  return <div ref={host} className="absolute inset-0" aria-hidden />;
}
