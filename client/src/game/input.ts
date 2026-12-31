import type { Move } from "./game";

const SWIPE = 26; // px before a drag counts as a swipe

/**
 * Turns touches into moves. A move fires as soon as the finger has gone far
 * enough, not when it lifts, and one long drag can make several.
 */
export function listenForSwipes(element: HTMLElement, onMove: (move: Move) => void) {
  let id: number | null = null;
  let x = 0;
  let y = 0;

  function down(e: PointerEvent) {
    if ((e.target as HTMLElement).closest("button, [data-panel]")) return;
    id = e.pointerId;
    x = e.clientX;
    y = e.clientY;
  }
  function drag(e: PointerEvent) {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x;
    const dy = e.clientY - y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    if (Math.abs(dx) > Math.abs(dy)) onMove(dx < 0 ? "left" : "right");
    else onMove(dy < 0 ? "jump" : "slide");
    // Ask for more travel before a second move in the same drag.
    x = e.clientX + Math.sign(dx) * (Math.abs(dx) > Math.abs(dy) ? SWIPE : 0);
    y = e.clientY + Math.sign(dy) * (Math.abs(dy) > Math.abs(dx) ? SWIPE : 0);
  }
  function up(e: PointerEvent) {
    if (e.pointerId === id) id = null;
  }
  element.addEventListener("pointerdown", down);
  element.addEventListener("pointermove", drag);
  element.addEventListener("pointerup", up);
  element.addEventListener("pointercancel", up);
  return () => {
    element.removeEventListener("pointerdown", down);
    element.removeEventListener("pointermove", drag);
    element.removeEventListener("pointerup", up);
    element.removeEventListener("pointercancel", up);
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
