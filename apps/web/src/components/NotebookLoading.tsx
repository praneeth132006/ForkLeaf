import React from "react";

/**
 * What the editor shows while a notebook is still arriving.
 *
 * Reloading the page with a repository connected used to show "Your notebook
 * is empty" and "No notes yet" for the second or two GitHub took to list the
 * files: the same words as a repository with nothing in it, which read as
 * "your notes are gone" rather than "wait a moment".
 */
export function NotebookLoading({ label }: { label: string }) {
  return (
    <div
      className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center"
      role="status"
      aria-live="polite"
    >
      <span
        className="h-8 w-8 rounded-full border-2 border-[var(--fl-border)] border-t-[var(--fl-accent)] motion-safe:animate-spin"
        aria-hidden="true"
      />
      <p className="text-[14px] text-[var(--fl-muted)]">{label}</p>
    </div>
  );
}

/** Placeholder rows for the file list, in the shape of the rows to come. */
export function TreeLoading() {
  const widths = ["w-3/4", "w-1/2", "w-2/3", "w-3/5", "w-1/2", "w-2/3"];
  return (
    <div className="px-3 py-2" role="status" aria-label="Loading notes">
      {widths.map((width, index) => (
        <div key={index} className="flex items-center gap-2 py-1.5">
          <span className="h-3.5 w-3.5 shrink-0 rounded bg-[var(--fl-elevated)] motion-safe:animate-pulse" />
          <span
            className={`h-3 ${width} rounded bg-[var(--fl-elevated)] motion-safe:animate-pulse`}
          />
        </div>
      ))}
    </div>
  );
}
