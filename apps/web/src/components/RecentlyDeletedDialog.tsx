"use client";

import { useCallback, useEffect, useState } from "react";
import { Preview } from "@forkleaf/editor";
import { KEEP_DELETED_DAYS, type DeletedContent, type DeletedItem } from "@forkleaf/store";
import { Dialog } from "@/components/Dialog";
import { relativeTime } from "@/lib/relative-time";

/**
 * What was deleted on this device in the last month, and a way to undo it.
 *
 * Works for every notebook, connected or not. For one that lives only in this
 * browser it is the only way back, which is why it exists.
 */
export interface RecentlyDeletedDialogProps {
  onClose: () => void;
  load: () => Promise<DeletedItem[]>;
  read: (id: string) => Promise<DeletedContent | undefined>;
  /** Puts items back; resolves to where each landed. */
  onRestore: (ids: readonly string[]) => Promise<string[]>;
  onForget: (ids: readonly string[]) => Promise<void>;
  onOpenNote: (path: string) => void;
  /** Opens the search through the repository's history, when there is one. */
  onSearchHistory?: () => void;
}

export function RecentlyDeletedDialog({
  onClose,
  load,
  read,
  onRestore,
  onForget,
  onOpenNote,
  onSearchHistory,
}: RecentlyDeletedDialogProps) {
  const [items, setItems] = useState<DeletedItem[] | null>(null);
  const [open, setOpen] = useState<DeletedContent | null>(null);
  const [restored, setRestored] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<string | "all" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    load().then(
      (found) => live && setItems(found),
      () => live && setProblem("The deleted notes could not be read."),
    );
    return () => {
      live = false;
    };
  }, [load]);

  const act = useCallback(
    async (work: () => Promise<void>, failed: string) => {
      setBusy(true);
      setProblem(null);
      try {
        await work();
        setItems(await load());
      } catch {
        setProblem(failed);
      } finally {
        setBusy(false);
        setConfirming(null);
      }
    },
    [load],
  );

  const restore = (ids: string[]) =>
    act(async () => {
      const landed = await onRestore(ids);
      setRestored((current) => [...landed, ...current]);
      setOpen(null);
    }, "That could not be brought back. Nothing was removed from this list.");

  const forget = (ids: string[]) =>
    act(async () => {
      await onForget(ids);
      setOpen((current) => (current && ids.includes(current.id) ? null : current));
    }, "That could not be deleted.");

  const small =
    "min-h-6 rounded border border-[var(--fl-border)] px-2 py-0.5 text-[12px] font-medium hover:bg-[var(--fl-surface)] disabled:opacity-50";

  return (
    <Dialog
      title="Recently deleted"
      subtitle={`Kept on this device for ${KEEP_DELETED_DAYS} days, then removed for good`}
      onClose={onClose}
      wide
      steady
    >
      <div className="flex min-h-0 flex-col gap-3 text-[13px]">
        {problem && (
          <p role="alert" className="text-[var(--fl-danger)]">
            {problem}
          </p>
        )}
        {restored.length > 0 && (
          <p role="status" className="flex flex-wrap items-center gap-2 text-[var(--fl-text)]">
            Brought back:
            {restored.map((path) => (
              <button key={path} type="button" className={small} onClick={() => onOpenNote(path)}>
                Open {path}
              </button>
            ))}
          </p>
        )}

        {items === null && !problem && <p className="text-[var(--fl-muted)]">Looking…</p>}
        {items?.length === 0 && (
          <p className="text-[var(--fl-muted)]">
            Nothing here. A note you delete on this device waits here for {KEEP_DELETED_DAYS} days.
          </p>
        )}

        {items && items.length > 0 && (
          <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[minmax(15rem,22rem)_1fr]">
            <ul className="min-h-0 space-y-1 overflow-y-auto rounded-xl border border-[var(--fl-border)] p-1.5">
              {items.map((item) => (
                <li key={item.id} className="rounded-lg p-1.5 hover:bg-[var(--fl-elevated)]">
                  <button
                    type="button"
                    aria-current={open?.id === item.id}
                    onClick={() =>
                      void read(item.id).then(
                        (content) => setOpen(content ?? null),
                        () => setProblem(`${item.path} could not be read.`),
                      )
                    }
                    className="block w-full break-words text-left text-[var(--fl-text)]"
                  >
                    {item.path}
                  </button>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5">
                    <span className="mr-auto text-[12px] text-[var(--fl-muted)]">
                      {relativeTime(item.deletedAt)}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void restore([item.id])}
                      aria-label={`Bring back ${item.path}`}
                      className={small}
                    >
                      Bring back
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        confirming === item.id ? void forget([item.id]) : setConfirming(item.id)
                      }
                      aria-label={
                        confirming === item.id
                          ? `Really delete ${item.path} for good`
                          : `Delete ${item.path} for good`
                      }
                      className={`${small} text-[var(--fl-danger)]`}
                    >
                      {confirming === item.id ? "Really delete?" : "Delete for good"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="min-h-0 overflow-y-auto rounded-xl border border-[var(--fl-border)] p-3">
              {!open && <p className="text-[var(--fl-muted)]">Pick one to read it here.</p>}
              {open && open.raw === null && (
                <p className="text-[var(--fl-muted)]">{open.path} is a file, not a note.</p>
              )}
              {open?.raw != null && <Preview markdown={open.raw} />}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {items && items.length > 0 && (
            <button
              type="button"
              disabled={busy}
              className="fl-btn !py-1.5"
              onClick={() =>
                confirming === "all"
                  ? void forget(items.map((item) => item.id))
                  : setConfirming("all")
              }
            >
              {confirming === "all" ? "Really empty it? This cannot be undone" : "Empty this list"}
            </button>
          )}
          {onSearchHistory && (
            <button type="button" className="fl-btn !py-1.5" onClick={onSearchHistory}>
              Look further back, in the repository’s history
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
