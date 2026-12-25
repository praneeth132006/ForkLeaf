import type { KeyboardEvent } from "react";

/**
 * The keyboard half of a row of tabs.
 *
 * `role="tablist"` tells a screen reader that the arrow keys move between the
 * tabs, so they have to. Goes on the tablist; the tabs themselves need only
 * `role="tab"`, and `tabStop` so that Tab stops at the chosen one.
 */
export function tabKeys(event: KeyboardEvent<HTMLElement>): void {
  const target = event.target;
  if (!(target instanceof HTMLElement) || target.getAttribute("role") !== "tab") return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  const tabs = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]')];
  const at = tabs.indexOf(target);
  const last = tabs.length - 1;
  const next = {
    ArrowRight: at === last ? 0 : at + 1,
    ArrowLeft: at <= 0 ? last : at - 1,
    Home: 0,
    End: last,
  }[event.key];
  if (next === undefined) return;

  event.preventDefault();
  tabs[next]?.focus();
  tabs[next]?.click();
}

/** One stop for the whole row: the tab that is chosen. */
export const tabStop = (selected: boolean): 0 | -1 => (selected ? 0 : -1);
