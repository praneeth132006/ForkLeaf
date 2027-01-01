/**
 * Whether anybody is using the page, not merely whether it is on screen.
 *
 * A tab left open on a second monitor is "visible" all day, and everything
 * that asks the server on a timer went on asking at full speed. The server is
 * paid for by the time requests keep it busy, so timers slow down once nobody
 * has touched the page for a while, and ask at once when somebody does.
 */

/** Long enough to read a screenful without touching anything. */
export const AWAY_AFTER_MS = 5 * 60_000;

/** How much slower timers run while nobody is there. */
export const AWAY_FACTOR = 4;

const SIGNS = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "focus"] as const;

let lastSign = Date.now();
const waiting = new Set<() => void>();

export function isAway(): boolean {
  return waiting.size > 0 && Date.now() - lastSign >= AWAY_AFTER_MS;
}

/** A timer's delay, stretched while nobody is there. */
export function paced(ms: number): number {
  return isAway() ? ms * AWAY_FACTOR : ms;
}

function onSign() {
  const wasAway = isAway();
  lastSign = Date.now();
  if (wasAway) for (const callback of [...waiting]) callback();
}

/**
 * Calls back when somebody returns after being away. The page is only watched
 * while something is waiting to know; `paced` never stretches without it.
 */
export function onReturn(callback: () => void): () => void {
  if (waiting.size === 0) {
    lastSign = Date.now();
    for (const sign of SIGNS) window.addEventListener(sign, onSign, { passive: true });
  }
  // Its own function, so one callback given twice is two registrations.
  const entry = () => callback();
  waiting.add(entry);
  return () => {
    if (!waiting.delete(entry) || waiting.size > 0) return;
    for (const sign of SIGNS) window.removeEventListener(sign, onSign);
  };
}
