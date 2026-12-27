/**
 * Whether a picture too big for GitHub is resized without being asked about.
 *
 * On unless switched off: a screenshot over the limit is almost never one
 * somebody needs at full size, and until it is smaller it cannot be sent. Off
 * is for whoever would rather choose, since the smaller copy replaces the
 * original.
 */
const KEY = "forkleaf:resize-pictures";
const CHANGED = "forkleaf:resize-pictures-changed";

export function resizesPictures(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setResizesPictures(on: boolean): void {
  try {
    if (on) window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, "off");
  } catch {
    // Nowhere to keep it.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function onResizesPictures(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}
