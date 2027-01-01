"use client";

import Link from "@/components/Link";
import type { IndexEntry } from "@/lib/library";
import { formatWhen } from "./NoteList";

/**
 * The notes last worked on, as the latest commits on a line: across the page
 * where there is room for it, down the page where there is not.
 */
export function RecentCommits({
  entries,
  editorHref,
}: {
  entries: IndexEntry[];
  editorHref: (entry: IndexEntry) => string;
}) {
  return (
    <ol className="fl-recent">
      {entries.map((entry, index) => (
        <li key={entry.id}>
          <Link
            href={editorHref(entry)}
            className="group/commit block focus-visible:outline-offset-4"
          >
            <span
              aria-hidden="true"
              className={`fl-recent-dot rounded-full border-2 border-[var(--fl-accent)] transition-colors group-hover/commit:bg-[var(--fl-accent)] ${
                index === 0 ? "bg-[var(--fl-accent)]" : "bg-[var(--fl-bg)]"
              }`}
            />
            <span className="line-clamp-2 text-[15px] font-medium leading-snug text-[var(--fl-text)] transition-colors group-hover/commit:text-[var(--fl-accent)]">
              {entry.title}
            </span>
            {entry.folder && (
              <span className="mt-1 block truncate text-[12.5px] text-[var(--fl-muted)]">
                {entry.folder.split("/").pop()}
              </span>
            )}
            <span className="mt-0.5 block text-[12.5px] text-[var(--fl-muted)]">
              {formatWhen(entry.updatedAt)}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
