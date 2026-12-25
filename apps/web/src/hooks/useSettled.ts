"use client";

import { useEffect, useState } from "react";

/** Notes up to this many characters are read again on every keystroke. */
export const LONG_NOTE = 20_000;

/**
 * A note as it was when the typing last paused.
 *
 * The outline and the statistics read the whole note, which in a long one took
 * longer than the time between two keys, so letters arrived late. Neither is
 * needed mid-word: in a long note they wait for a pause. Another note, or a
 * short one, is passed through at once.
 */
export function useSettled<T extends { path: string; content: string } | null | undefined>(
  note: T,
  pause = 400,
): T {
  const [settled, setSettled] = useState(note);
  const now = !note || note.content.length < LONG_NOTE || settled?.path !== note.path;
  if (now && settled !== note) setSettled(note);

  useEffect(() => {
    if (settled === note) return;
    const timer = window.setTimeout(() => setSettled(note), pause);
    return () => window.clearTimeout(timer);
  }, [note, settled, pause]);

  return now ? note : settled;
}
