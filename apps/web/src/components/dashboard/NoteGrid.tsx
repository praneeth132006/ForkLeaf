"use client";

import Link from "@/components/Link";
import type { IndexEntry } from "@/lib/library";
import { Snippet, formatWhen } from "./NoteList";
import type { SearchSnippet } from "@forkleaf/store";

/**
 * The note index as cards.
 *
 * The same entries as the list, given room to show the excerpt. Useful when
 * the titles in a repository are near-identical — a folder of dated meeting
 * notes, say — and the first line of prose is what actually tells them apart.
 */
export function NoteGrid({
  entries,
  editorHref,
  emptyMessage,
  snippets,
}: {
  entries: IndexEntry[];
  editorHref: (entry: IndexEntry) => string;
  emptyMessage: string;
  /** The matching line per note id, when a full-text search produced one. */
  snippets?: Map<string, SearchSnippet>;
}) {
  if (entries.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[var(--fl-border)] px-6 py-12 text-center text-sm text-[var(--fl-muted)]">
        {emptyMessage}
      </p>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map((entry) => (
        <Link
          key={entry.id}
          href={editorHref(entry)}
          className="flex flex-col rounded-2xl border border-[var(--fl-border)] bg-[var(--fl-surface)] p-5 transition-colors hover:border-[var(--fl-accent)]"
        >
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-[var(--fl-text)]">
              {entry.title}
            </span>
            {entry.dirty && (
              <span className="shrink-0 rounded-full bg-[var(--fl-warn)]/12 px-1.5 py-0.5 text-[11px] font-medium text-[var(--fl-warn)]">
                unpushed
              </span>
            )}
          </span>

          {snippets?.get(entry.id) ? (
            <Snippet
              snippet={snippets.get(entry.id)!}
              className="mt-1.5 line-clamp-3 !text-[13px]"
            />
          ) : (
            <span className="mt-1.5 line-clamp-3 text-[13px] leading-relaxed text-[var(--fl-muted)]">
              {entry.excerpt || (entry.indexed ? "No text yet." : "Not read yet.")}
            </span>
          )}

          <span className="mt-auto flex items-center gap-x-2 overflow-hidden pt-4 text-[12.5px] text-[var(--fl-muted)]">
            {entry.folder && (
              <span className="min-w-0 truncate" title={entry.folder}>
                {entry.folder.split("/").pop()}
              </span>
            )}
            {entry.tags.slice(0, 2).map((tag) => (
              <span key={tag} className="shrink-0 text-[var(--fl-accent)]">
                #{tag}
              </span>
            ))}
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-2 text-[12.5px] text-[var(--fl-muted)]">
            <span>{entry.indexed ? `${entry.words.toLocaleString()} words` : "not read yet"}</span>
            {entry.updatedAt && <span>{formatWhen(entry.updatedAt)}</span>}
          </span>
        </Link>
      ))}
    </div>
  );
}
