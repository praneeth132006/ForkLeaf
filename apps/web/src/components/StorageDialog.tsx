"use client";

import { useEffect, useState } from "react";
import { Dialog } from "@/components/Dialog";
import {
  backupDue,
  lastBackup,
  markBackup,
  measureNotes,
  readableSize,
} from "@/lib/storage-report";

/** What the notebook takes up, whether the browser will keep it, and a copy to keep. */
export function StorageDialog({
  workspaceId,
  isLocal,
  loadNotes,
  onBackup,
  onOpenNote,
  onClose,
}: {
  workspaceId: string;
  isLocal: boolean;
  loadNotes: () => Promise<{ path: string; title: string; content: string }[]>;
  /** Saves every note as a .zip. */
  onBackup: () => Promise<void>;
  onOpenNote: (path: string) => void;
  onClose: () => void;
}) {
  const [report, setReport] = useState<ReturnType<typeof measureNotes> | null>(null);
  const [space, setSpace] = useState<{ used: number; quota: number } | null>(null);
  const [kept, setKept] = useState<boolean | null>(null);
  const [asked, setAsked] = useState(false);
  const [backedUp, setBackedUp] = useState(() => lastBackup(workspaceId));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    loadNotes().then(
      (notes) => live && setReport(measureNotes(notes)),
      () => live && setProblem("Your notes could not be read."),
    );
    void navigator.storage?.estimate?.().then(
      ({ usage, quota }) => live && quota && setSpace({ used: usage ?? 0, quota }),
      () => undefined,
    );
    void navigator.storage?.persisted?.().then(
      (is) => live && setKept(is),
      () => undefined,
    );
    return () => {
      live = false;
    };
    // Read once, when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const backup = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await onBackup();
      markBackup(workspaceId);
      setBackedUp(Date.now());
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "The copy could not be made.");
    } finally {
      setBusy(false);
    }
  };

  const heading = "mb-2 text-[15px] font-semibold";
  return (
    <Dialog
      title="Storage and backup"
      subtitle={isLocal ? "These notes are only in this browser" : "These notes are also on GitHub"}
      onClose={onClose}
      wide
      steady
    >
      <div className="flex flex-col gap-6 text-[14px] text-[var(--fl-text)]">
        <section aria-label="Backup">
          <h3 className={heading}>Backup</h3>
          <p className="mb-3 text-[var(--fl-muted)]">
            {backedUp
              ? `Last copy: ${new Date(backedUp).toLocaleDateString(undefined, { dateStyle: "long" })}.`
              : "No copy has been saved from this browser yet."}{" "}
            {isLocal && report && backupDue(backedUp, report.count) && (
              <strong className="text-[var(--fl-text)]">It is time for one.</strong>
            )}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => void backup()}
            className="fl-btn fl-btn-primary"
          >
            {busy ? "Collecting your notes…" : "Save a copy of every note (.zip)"}
          </button>
          {problem && (
            <p role="alert" className="mt-2 text-[var(--fl-danger)]">
              {problem}
            </p>
          )}
        </section>

        <section aria-label="Space">
          <h3 className={heading}>Space</h3>
          {space && (
            <>
              <p className="mb-1.5">
                ForkLeaf uses {readableSize(space.used)} of about {readableSize(space.quota)} this
                browser allows.
              </p>
              <div
                role="meter"
                aria-label="Space used"
                aria-valuemin={0}
                aria-valuemax={space.quota}
                aria-valuenow={space.used}
                aria-valuetext={`${readableSize(space.used)} of ${readableSize(space.quota)}`}
                className="h-2 overflow-hidden rounded-full bg-[var(--fl-elevated)]"
              >
                <div
                  className="h-full min-w-1 bg-[var(--fl-accent)]"
                  style={{ width: `${Math.min(100, (space.used / space.quota) * 100)}%` }}
                />
              </div>
            </>
          )}
          {kept === true && (
            <p className="mt-2 text-[var(--fl-muted)]">
              The browser has agreed not to clear these notes to make room.
            </p>
          )}
          {kept === false && (
            <p className="mt-2 text-[var(--fl-muted)]">
              A browser short of space may clear what sites keep.{" "}
              {asked ? (
                "It did not agree to keep these. Installing ForkLeaf or bookmarking it can change that."
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    void navigator.storage.persist().then((is) => {
                      setKept(is);
                      setAsked(true);
                    })
                  }
                  className="underline underline-offset-2 hover:text-[var(--fl-text)]"
                >
                  Ask it to keep my notes
                </button>
              )}
            </p>
          )}
        </section>

        <section aria-label="Largest notes">
          <h3 className={heading}>Largest notes</h3>
          {!report && !problem && (
            <p role="status" className="text-[var(--fl-muted)]">
              Measuring…
            </p>
          )}
          {report && (
            <>
              <p className="mb-2 text-[var(--fl-muted)]">
                {report.count} {report.count === 1 ? "note" : "notes"}, {readableSize(report.total)}{" "}
                of text.
              </p>
              <ul>
                {report.largest.map((note) => (
                  <li key={note.path}>
                    <button
                      type="button"
                      onClick={() => onOpenNote(note.path)}
                      className="flex w-full items-baseline gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-[var(--fl-elevated)]"
                    >
                      <span className="min-w-0 flex-1 truncate">{note.title}</span>
                      <span className="text-[13px] tabular-nums text-[var(--fl-muted)]">
                        {readableSize(note.bytes)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </Dialog>
  );
}
