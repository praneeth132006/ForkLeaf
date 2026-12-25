"use client";

import { useMemo, useState } from "react";
import { claimsInNote, type SupportIndex } from "@/lib/claims";

/**
 * What the claim checker found, said in words.
 *
 * The underlines alone explain nothing, and Source has none. This counts the
 * claims, lists each with what backs it, and goes to its line.
 */
export function ClaimsBar({
  index,
  content,
  path,
  onGo,
  onOpen,
  onStop,
}: {
  /** Null while the notebook is still being read. */
  index: SupportIndex | null;
  content: string;
  path: string;
  onGo: (line: number) => void;
  onOpen: (path: string, line: number) => void;
  onStop: () => void;
}) {
  const [open, setOpen] = useState(false);
  const claims = useMemo(
    () => (index ? claimsInNote(index, content, path) : []),
    [index, content, path],
  );
  const loose = claims.filter((claim) => claim.source === null);
  const backed = claims.length - loose.length;
  const quiet = "rounded-md px-1.5 py-0.5 underline underline-offset-2 hover:text-[var(--fl-text)]";

  return (
    <section
      aria-label="Claims in this note"
      className="shrink-0 border-t border-[var(--fl-border)] bg-[var(--fl-surface)] px-4 py-1.5 text-[12.5px] text-[var(--fl-muted)]"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span role="status" className="text-[var(--fl-text)]">
          {!index
            ? "Reading your notes to check claims…"
            : claims.length === 0
              ? "No claims found to check in this note."
              : `${claims.length} claim${claims.length === 1 ? "" : "s"}: ${backed} backed by your notes, ${loose.length} not yet`}
        </span>
        {claims.length > 0 && (
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
            className={quiet}
          >
            {open ? "Hide the list" : "Show the list"}
          </button>
        )}
        <span title="English, Spanish, French, German, Portuguese, Italian, Dutch, Hindi, Chinese and Japanese">
          Understands ten languages.
        </span>
        <button type="button" onClick={onStop} className={`${quiet} ml-auto`}>
          Stop checking
        </button>
      </div>
      {open && (
        <ul className="mt-1.5 max-h-48 space-y-1 overflow-y-auto pb-1">
          {[...loose, ...claims.filter((claim) => claim.source !== null)].map((claim, at) => (
            <li key={at} className="flex items-baseline gap-2">
              <span
                className={`w-16 shrink-0 text-[11.5px] font-medium ${
                  claim.source ? "text-[var(--fl-accent)]" : "text-[var(--fl-warn)]"
                }`}
              >
                {claim.source ? "Backed" : "Not yet"}
              </span>
              <button
                type="button"
                onClick={() => onGo(claim.line)}
                title={`Go to line ${claim.line}`}
                className="min-w-0 flex-1 text-left text-[var(--fl-text)] hover:underline"
              >
                {claim.text}
              </button>
              {claim.source && (
                <button
                  type="button"
                  onClick={() => onOpen(claim.source!.path, claim.source!.line)}
                  title={claim.source.text}
                  className="max-w-[35%] shrink-0 truncate underline underline-offset-2"
                >
                  {claim.source.title}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
