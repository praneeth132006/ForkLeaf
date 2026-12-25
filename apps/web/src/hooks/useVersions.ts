"use client";

import { useEffect, useRef } from "react";
import { forgetVersions, keepVersion, VERSION_EVERY_MS } from "@/lib/versions";

/**
 * Puts a note's text aside as it is edited.
 *
 * What is kept is the text *before* a change: once when the note is first
 * touched, then again every few minutes for as long as it goes on changing.
 */
export function useVersions(
  workspaceId: string | null,
  path: string | null,
  content: string | null,
  sealed: boolean,
): void {
  const seen = useRef<{ key: string; content: string; keptAt: number; sealed: boolean } | null>(
    null,
  );

  useEffect(() => {
    if (!workspaceId || !path || content === null) return;
    const key = `${workspaceId}::${path}`;
    const last = seen.current;
    const fresh = () => {
      seen.current = { key, content, keptAt: 0, sealed };
    };
    // Kept versions are a convenience. A browser that will not store them must
    // not disturb the writing.
    const quietly = (work: Promise<void>) => void work.catch(() => undefined);

    if (sealed) {
      if (last?.key !== key || !last.sealed) quietly(forgetVersions(workspaceId, path));
      return fresh();
    }
    if (last?.key !== key || last.sealed) return fresh();
    if (last.content === content) return;
    const now = Date.now();
    if (now - last.keptAt >= VERSION_EVERY_MS) {
      quietly(keepVersion(workspaceId, path, last.content, now));
      last.keptAt = now;
    }
    last.content = content;
  }, [workspaceId, path, content, sealed]);
}
