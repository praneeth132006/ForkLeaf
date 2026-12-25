/** Which of the columns beside the note stay away until the mouse reaches their edge. */
export type EdgeColumns = "off" | "left" | "right" | "both";

export const EDGE_COLUMNS: readonly { value: EdgeColumns; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "left", label: "Left side" },
  { value: "right", label: "Right side" },
  { value: "both", label: "Both sides" },
];

const KEY = "forkleaf:edge-columns";
const CHANGED = "forkleaf:edge-columns-changed";

export function readEdgeColumns(): EdgeColumns {
  try {
    const stored = window.localStorage.getItem(KEY);
    return EDGE_COLUMNS.find((option) => option.value === stored)?.value ?? "off";
  } catch {
    return "off";
  }
}

export function writeEdgeColumns(value: EdgeColumns): void {
  try {
    if (value === "off") window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, value);
  } catch {
    // Nowhere to keep it.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function onEdgeColumns(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}
