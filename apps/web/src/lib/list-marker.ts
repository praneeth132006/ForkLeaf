/** The bullet Rich view gives a note's first list. Read by the editor package. */
const KEY = "forkleaf:list-marker";

export function readListMarker(): string {
  try {
    return window.localStorage.getItem(KEY) ?? "-";
  } catch {
    return "-";
  }
}

export function writeListMarker(marker: string): void {
  try {
    window.localStorage.setItem(KEY, marker);
  } catch {
    // Nowhere to keep it: the next list gets a dash.
  }
}
