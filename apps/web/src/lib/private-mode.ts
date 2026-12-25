/**
 * One switch for working on something sensitive: nothing is counted, nothing
 * goes to an AI service, no picture is asked for from another site, and
 * unlocked notes lock themselves sooner. Saving to GitHub is not touched,
 * because that is where the notes were asked to go.
 */
const KEY = "forkleaf:private-mode";
const CHANGED = "forkleaf:private-mode-changed";

export const PRIVATE_LOCK_MINUTES = 3;

export function privateMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function setPrivateMode(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(KEY, "on");
    else window.localStorage.removeItem(KEY);
  } catch {
    // Nowhere to keep it.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function onPrivateMode(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}
