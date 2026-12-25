"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { DiffView } from "@/components/DiffView";
import { KEEP_VERSION_DAYS, type NoteVersion } from "@/lib/versions";

/** Earlier versions of the open note, kept in this browser, and a way back to one. */
export function VersionsDialog({
  current,
  load,
  onRestore,
  onClose,
  onGitHub,
}: {
  current: string;
  load: () => Promise<NoteVersion[]>;
  onRestore: (content: string) => void;
  onClose: () => void;
  /** Opens the history on GitHub, for a notebook that has one. */
  onGitHub?: () => void;
}) {
  const [versions, setVersions] = useState<NoteVersion[] | null>(null);
  const [problem, setProblem] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    load().then(
      (found) => {
        if (!live) return;
        const changed = found.filter((version) => version.content !== current);
        setVersions(changed);
        setPicked(changed[0]?.id ?? null);
      },
      () => live && setProblem(true),
    );
    return () => {
      live = false;
    };
    // Read once, when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shown = versions?.find((version) => version.id === picked);
  const when = (at: number) =>
    new Date(at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

  return (
    <Dialog
      title="Earlier versions"
      subtitle={`Kept in this browser for ${KEEP_VERSION_DAYS} days, every ten minutes while you write`}
      onClose={onClose}
      wide
      steady
      expandable
    >
      <div className="flex min-h-full flex-col gap-3 text-[13px] text-[var(--fl-text)]">
        {onGitHub && (
          <p className="text-[var(--fl-muted)]">
            Every synced version is on GitHub too.{" "}
            <button type="button" onClick={onGitHub} className="underline underline-offset-2">
              Show that history
            </button>
          </p>
        )}
        {problem && (
          <p role="alert" className="text-[var(--fl-danger)]">
            This browser would not open the versions it keeps.
          </p>
        )}
        {!versions && !problem && (
          <p role="status" className="text-[var(--fl-muted)]">
            Reading versions…
          </p>
        )}
        {versions?.length === 0 && (
          <p className="text-[var(--fl-muted)]">
            None yet. The next time this note changes, the text as it is now is kept here.
          </p>
        )}
        {versions && shown && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2">
                Until
                <select
                  value={shown.id}
                  onChange={(event) => setPicked(Number(event.target.value))}
                  className="h-9 rounded-lg border border-[var(--fl-border-strong)] bg-[var(--fl-surface)] px-2.5"
                >
                  {versions.map((version) => (
                    <option key={version.id} value={version.id}>
                      {when(version.at)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => onRestore(shown.content)}
                className="fl-btn fl-btn-primary ml-auto"
              >
                Put this version back
              </button>
            </div>
            <DiffView
              oldText={shown.content}
              newText={current}
              oldLabel={when(shown.at)}
              newLabel="Now"
              className="min-h-0 flex-1"
            />
          </>
        )}
      </div>
    </Dialog>
  );
}
