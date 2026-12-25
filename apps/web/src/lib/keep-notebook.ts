/**
 * Whether every note of a GitHub notebook is kept on this device.
 *
 * On unless switched off: search, links and the study tools can only read what
 * is here, and so can somebody without a connection. Off is for a borrowed
 * computer, where only the notes opened should be left behind.
 */
const KEY = "forkleaf:keep-notebook";
const CHANGED = "forkleaf:keep-notebook-changed";

export function keepsNotebook(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setKeepsNotebook(on: boolean): void {
  try {
    if (on) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, "off");
  } catch {
    // Nowhere to keep it.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function onKeepsNotebook(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}

/** Somebody paying for each megabyte has asked their browser to hold back. */
export function savingData(): boolean {
  const { connection } = navigator as { connection?: { saveData?: boolean } };
  return connection?.saveData === true;
}
