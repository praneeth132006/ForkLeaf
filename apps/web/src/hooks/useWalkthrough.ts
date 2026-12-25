"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Note, Workspace } from "@forkleaf/types";
import type { WalkthroughResult } from "@/components/Walkthrough";
import { track } from "@/lib/firebase/analytics";
import { isNewcomer, markWalkthroughSeen, walkthroughSeen } from "@/lib/walkthrough";

/**
 * The tour of the editor: open or not, and offered once to somebody new.
 *
 * `quiet` holds it back while the editor is still loading, and for anybody who
 * came for something in particular: a link to one note is a reason to show that
 * note.
 */
export function useWalkthrough({
  quiet,
  workspaces,
  loadNotes,
  prepare,
}: {
  quiet: boolean;
  workspaces: readonly Workspace[];
  loadNotes: () => Promise<Note[]>;
  /** Puts a note on screen for the tour to point at, when there is none. */
  prepare: () => Promise<void>;
}) {
  const [touring, setTouring] = useState(false);
  const ready = useRef(prepare);
  useEffect(() => {
    ready.current = prepare;
  });
  const begin = useCallback(async () => {
    // A tour with nothing to point at is still better than none.
    await ready.current().catch(() => undefined);
    setTouring(true);
  }, []);

  useEffect(() => {
    if (quiet || walkthroughSeen()) return;
    let live = true;
    // A moment for the editor to finish arriving, so nothing moves under it.
    const timer = window.setTimeout(() => {
      void loadNotes().then((notes) => {
        if (!live) return;
        if (isNewcomer(workspaces, notes, Date.now())) {
          track("tour_started", { offered: true });
          void begin();
        } else markWalkthroughSeen();
      });
    }, 600);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [quiet, loadNotes, workspaces, begin]);

  const startTour = useCallback(() => {
    track("tour_started", { offered: false });
    void begin();
  }, [begin]);
  const closeTour = useCallback((result: WalkthroughResult) => {
    track("tour_closed", { ...result });
    markWalkthroughSeen();
    setTouring(false);
  }, []);

  return { touring, startTour, closeTour };
}
