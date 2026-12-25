/**
 * How large the writing and the interface are.
 *
 * Kept as attributes on `<html>`, which the stylesheet reads, and applied by
 * the same script that sets the theme so the page never changes size after it
 * has been drawn.
 */
export type DisplaySize = "normal" | "large" | "larger";
export const DISPLAY_SIZES: readonly { value: DisplaySize; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "large", label: "Large" },
  { value: "larger", label: "Larger" },
];

export const TEXT_SIZE_KEY = "forkleaf:text-size";
export const UI_SIZE_KEY = "forkleaf:ui-size";
type Which = "textSize" | "uiSize";
const KEYS: Record<Which, string> = { textSize: TEXT_SIZE_KEY, uiSize: UI_SIZE_KEY };
const CHANGED = "forkleaf:display-size-changed";

export function readDisplaySize(which: Which): DisplaySize {
  const value = document.documentElement.dataset[which];
  return value === "large" || value === "larger" ? value : "normal";
}

export function writeDisplaySize(which: Which, size: DisplaySize): void {
  document.documentElement.dataset[which] = size;
  try {
    window.localStorage.setItem(KEYS[which], size);
  } catch {
    // Holds for this visit.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function onDisplaySize(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  return () => window.removeEventListener(CHANGED, listener);
}

const CONTRAST_KEY = "forkleaf:contrast";
/** "auto" asks the device; "more" is always on. */
export type Contrast = "auto" | "more";

export function readContrast(): Contrast {
  return document.documentElement.dataset.contrast === "more" ? "more" : "auto";
}

export function writeContrast(contrast: Contrast): void {
  document.documentElement.dataset.contrast = contrast;
  try {
    window.localStorage.setItem(CONTRAST_KEY, contrast);
  } catch {
    // Holds for this visit.
  }
  window.dispatchEvent(new Event(CHANGED));
}

/** Part of the script in the page's head. */
export const DISPLAY_INIT = `
  try {
    root.dataset.textSize = localStorage.getItem(${JSON.stringify(TEXT_SIZE_KEY)}) || "normal";
    root.dataset.uiSize = localStorage.getItem(${JSON.stringify(UI_SIZE_KEY)}) || "normal";
    root.dataset.contrast = localStorage.getItem(${JSON.stringify(CONTRAST_KEY)}) || "auto";
  } catch (e) {}
`;
