import { type KeyboardEvent, type RefObject, useLayoutEffect } from "react";

const CONTROLS = "button:not(:disabled), select:not(:disabled)";

/** The bar's own controls, without those of a menu that has opened from it. */
function controlsOf(bar: HTMLElement): HTMLElement[] {
  return [...bar.querySelectorAll<HTMLElement>(CONTROLS)].filter(
    (control) => !control.closest("[data-popup]"),
  );
}

/**
 * Makes a toolbar a single stop for Tab, with the arrow keys inside it.
 *
 * Twenty buttons that are each a stop are twenty presses between the title and
 * the text, every time. Kept on the elements rather than in state, because
 * which buttons there are changes with the width, the caret and the note.
 */
export function useOneStop(bar: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    if (!bar.current) return;
    const controls = controlsOf(bar.current);
    const stop = controls.find((control) => control.dataset.stop) ?? controls[0];
    for (const control of controls) control.tabIndex = control === stop ? 0 : -1;
  });

  return (event: KeyboardEvent<HTMLElement>) => {
    if (!bar.current || event.metaKey || event.ctrlKey || event.altKey) return;
    const controls = controlsOf(bar.current);
    const at = controls.indexOf(event.target as HTMLElement);
    if (at === -1) return;

    const last = controls.length - 1;
    const to = {
      ArrowRight: at === last ? 0 : at + 1,
      ArrowLeft: at === 0 ? last : at - 1,
      Home: 0,
      End: last,
    }[event.key];
    const next = to === undefined ? undefined : controls[to];
    if (!next) return;

    event.preventDefault();
    for (const control of controls) {
      control.tabIndex = control === next ? 0 : -1;
      delete control.dataset.stop;
    }
    next.dataset.stop = "true";
    next.focus();
  };
}
