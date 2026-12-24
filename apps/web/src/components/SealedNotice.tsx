"use client";

import { createContext, useContext, useEffect, useState } from "react";

/** Counts the notebook's encrypted notes, for the tools that leave them out. */
export const SealedNotesContext = createContext<(() => Promise<number>) | null>(null);

/**
 * Says how many encrypted notes a tool did not look at.
 *
 * Leaving them out is right; doing it in silence is not, because "nothing
 * found" then means something other than what it says.
 */
export function SealedNotice({ left = "searched" }: { left?: string }) {
  const count = useContext(SealedNotesContext);
  const [sealed, setSealed] = useState(0);

  useEffect(() => {
    if (!count) return;
    let gone = false;
    count().then(
      (found) => {
        if (!gone) setSealed(found);
      },
      () => undefined,
    );
    return () => {
      gone = true;
    };
  }, [count]);

  if (sealed === 0) return null;
  return (
    <p role="note" className="text-[12px] text-[var(--fl-muted)]">
      {sealed === 1 ? "1 encrypted note was" : `${sealed} encrypted notes were`} not {left}.
    </p>
  );
}
