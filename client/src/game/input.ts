import type { Move } from "./game";

const SWIPE = 26; // px before a drag counts as a swipe
const TURN = 40; // px the other way before the same drag counts as another
const EDGE = 24; // px from the side where browsers start their "go back" swipe

/**
 * Reads one finger's drag. A move fires as soon as the finger has gone far
 * enough, not when it lifts. Going on in the same direction, however far, stays
 * one move; a clear turn makes another.
 */
export class Swipe {
  private x: number;
  private y: number;
  private last: Move | null = null;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
  }

  drag(x: number, y: number): Move | null {
    const dx = x - this.x;
    const dy = y - this.y;
    const sideways = Math.abs(dx) > Math.abs(dy);
    const move: Move = sideways ? (dx < 0 ? "left" : "right") : dy < 0 ? "jump" : "slide";
    if (move === this.last) {
      // Still the same swipe. Measure any turn from the furthest point.
      this.x = x;
      this.y = y;
      return null;
    }
    const travel = Math.max(Math.abs(dx), Math.abs(dy));
    if (travel < (this.last === null ? SWIPE : TURN)) return null;
    this.x = x;
    this.y = y;
    this.last = move;
    return move;
  }
}

/** Turns touches on an element into moves. */
export function listenForSwipes(element: HTMLElement, onMove: (move: Move) => void) {
  let id: number | null = null;
  let swipe = new Swipe(0, 0);

  const onControl = (e: Event) => (e.target as HTMLElement).closest("button, [data-panel]") !== null;
  function down(e: PointerEvent) {
    if (onControl(e)) return;
    id = e.pointerId;
    swipe = new Swipe(e.clientX, e.clientY);
  }
  function drag(e: PointerEvent) {
    if (e.pointerId !== id) return;
    const move = swipe.drag(e.clientX, e.clientY);
    if (move !== null) onMove(move);
  }
  function up(e: PointerEvent) {
    if (e.pointerId === id) id = null;
  }
  // A swipe that starts at the screen's edge should steer, not leave the run.
  function touch(e: TouchEvent) {
    const { clientX } = e.touches[0];
    if (!onControl(e) && (clientX < EDGE || clientX > window.innerWidth - EDGE)) e.preventDefault();
  }
  element.addEventListener("pointerdown", down);
  element.addEventListener("pointermove", drag);
  element.addEventListener("pointerup", up);
  element.addEventListener("pointercancel", up);
  element.addEventListener("touchstart", touch, { passive: false });
  return () => {
    element.removeEventListener("pointerdown", down);
    element.removeEventListener("pointermove", drag);
    element.removeEventListener("pointerup", up);
    element.removeEventListener("pointercancel", up);
    element.removeEventListener("touchstart", touch);
  };
}

const KEYS: Record<string, Move> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "jump",
  KeyW: "jump",
  Space: "jump",
  ArrowDown: "slide",
  KeyS: "slide",
};

export function moveForKey(e: KeyboardEvent): Move | null {
  return KEYS[e.code] ?? null;
}
