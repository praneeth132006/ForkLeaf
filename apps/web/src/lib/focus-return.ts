/**
 * Where the keyboard was, for putting it back when a dialog closes.
 *
 * Remembering the one element that was focused when the dialog opened is not
 * enough: it is often a menu item or a row of the command palette, which is
 * gone by the time the dialog closes. Focus then fell to the top of the page.
 * So the last few places are kept, and the most recent one still there wins.
 */

const KEPT = 12;
let trail: HTMLElement[] = [];

if (typeof document !== "undefined") {
  document.addEventListener("focusin", (event) => {
    const element = event.target;
    if (!(element instanceof HTMLElement)) return;
    trail = [...trail.filter((one) => one !== element && one.isConnected), element].slice(-KEPT);
  });
}

/** Focuses the latest place that still exists, outside whatever is closing. */
export function returnFocus(preferred: HTMLElement | null, closing: HTMLElement | null): void {
  const usable = (element: HTMLElement) =>
    element !== document.body &&
    element.isConnected &&
    !closing?.contains(element) &&
    !element.closest('[role="menu"], [inert], [hidden]');
  const target = [...trail, ...(preferred ? [preferred] : [])].reverse().find(usable);
  target?.focus({ preventScroll: true });
}
