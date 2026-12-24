"use client";

import { useCallback, useEffect, useState } from "react";
import type { Note, Workspace } from "@forkleaf/types";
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
}: {
  quiet: boolean;
  workspaces: readonly Workspace[];
  loadNotes: () => Promise<Note[]>;
}) {
  const [touring, setTouring] = useState(false);

  useEffect(() => {
    if (quiet || walkthroughSeen()) return;
    let live = true;
    // A moment for the editor to finish arriving, so nothing moves under it.
    const timer = window.setTimeout(() => {
      void loadNotes().then((notes) => {
        if (!live) return;
        if (isNewcomer(workspaces, notes, Date.now())) setTouring(true);
        else markWalkthroughSeen();
      });
    }, 600);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [quiet, loadNotes, workspaces]);

  const startTour = useCallback(() => setTouring(true), []);
  const closeTour = useCallback(() => {
    markWalkthroughSeen();
    setTouring(false);
  }, []);

  return { touring, startTour, closeTour };
}
