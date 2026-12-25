/**
 * The one place things are said aloud.
 *
 * A screen reader only reads a live region that was on the page before its
 * text changed, so a message drawn together with its own region is often not
 * read at all. This region is always there, and nothing is drawn.
 */

let region: HTMLElement | null = null;

function place(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  if (region?.isConnected) return region;
  region = document.createElement("div");
  region.setAttribute("role", "status");
  region.setAttribute("aria-live", "polite");
  region.dataset.announcer = "";
  region.className = "sr-only";
  document.body.append(region);
  return region;
}

let waiting: ReturnType<typeof setTimeout> | undefined;

/**
 * Says something once the last call is `after` milliseconds old, so a count
 * that changes with every letter is read when the typing stops.
 */
export function announce(text: string, after = 100): void {
  const element = place();
  if (!element) return;
  clearTimeout(waiting);
  // Emptied first: the same words twice are otherwise no change, and silent.
  element.textContent = "";
  waiting = setTimeout(() => {
    element.textContent = text;
  }, after);
}

/** "3 results for “tax”" */
export function resultsLine(count: number, query: string): string {
  if (count === 0) return `Nothing matches “${query}”.`;
  return `${count} ${count === 1 ? "result" : "results"} for “${query}”`;
}
