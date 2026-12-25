"use client";

import { useEffect, useRef } from "react";
import { announce } from "@/lib/announce";
import type { CursorPosition } from "@forkleaf/editor";
import type { SyncMode, SyncPreference, SyncState, Workspace } from "@forkleaf/types";
import { BranchMenu } from "./BranchMenu";
import { Marquee } from "./Marquee";
import { SyncModeMenu } from "./SyncModeMenu";
import { SyncProblem } from "./SyncProblem";

export interface EditorStatusBarProps {
  sync: SyncState;
  /**
   * True when GitHub has refused the session token.
   *
   * Separate from `sync.lastErrorCode`, which only knows about pushes: a
   * notebook with nothing queued to push has a clean sync state and a dead
   * sign-in at the same time, and this bar was reporting the first while the
   * second was the thing worth knowing.
   */
  sessionExpired?: boolean;
  /** How many notes this browser has refused to store. Nothing may say "saved". */
  unsaved?: number;
  workspace: Workspace | null;
  notePath: string | null;
  /**
   * The file on this machine this note came from, if it came from one.
   *
   * Worth its own place in the status bar rather than being folded into the
   * path: a note that writes back to `~/notes/meeting.md` when you press ⌘S
   * behaves differently from every other note, and the only honest place to
   * say so is where the reader already looks to see where they are.
   */
  localFile?: string | null;
  /** Caret position, when a source surface is on screen to report one. */
  cursor: CursorPosition | null;
  /** Word count of the open note. */
  words: number;
  /** True while a very long note goes without spelling and glossary underlines. */
  checksPaused?: boolean;
  /**
   * True when the open note is locked against editing.
   *
   * Stated here as well as in the header because this is the bar people read
   * to answer "is my writing safe" — and "why is nothing I type appearing" is
   * the same kind of question.
   */
  locked?: boolean;
  /** How this workspace is configured to push, and how to change it. */
  syncPreference: SyncPreference;
  onSyncModeChange: (mode: SyncMode, intervalMinutes?: number) => void | Promise<void>;
  onSyncNow: () => void;
  onShowConflicts: () => void;
  /** Moves the workspace to another branch of the same repository. */
  onSwitchBranch: (branch: string) => void | Promise<void>;
  /** Opens the pull-request flow for the current work. */
  onPropose: () => void;
  /**
   * Starts signing in again, and comes back here afterwards.
   *
   * Needed because "retry" is the wrong offer for an expired token: the queue
   * would push into the same 401 it just failed on, and the status bar would
   * report the same sentence again with nothing having moved. When the reason
   * is the sign-in, the button has to be the sign-in.
   */
  onSignIn: () => void;
  /** Removes one change that can never be pushed, and the file behind it. */
  onDiscardChange: (id: string) => void;
  /** Resizes an image too big to send, and pushes it again. */
  onShrinkChange: (
    id: string,
    targetBytes: number,
  ) => Promise<{ before: number; after: number; width: number; height: number }>;
  /** Opens the note an unsynced file lives in, so it can be dealt with. */
  onLocateChange: (path: string) => void;
  /**
   * Flashcards waiting to be studied today, or null while still counting.
   *
   * Spaced repetition only works if you come back, and nothing used to say
   * there was anything to come back to. Shown only when it is more than none.
   */
  dueCards?: number | null;
  /** Starts studying, straight onto the first card. */
  onStudy?: () => void;
}

/**
 * The bottom bar: what is happening with the user's data, at a glance.
 *
 * Deliberately explicit about the difference between "saved on this device" and
 * "pushed to GitHub" — an autosaving app that is vague about this is how people
 * end up believing they lost work.
 */
export function EditorStatusBar({
  sync,
  workspace,
  notePath,
  localFile,
  cursor,
  words,
  checksPaused = false,
  locked = false,
  syncPreference,
  onSyncModeChange,
  onSyncNow,
  onShowConflicts,
  onSwitchBranch,
  onPropose,
  onSignIn,
  onDiscardChange,
  onShrinkChange,
  onLocateChange,
  sessionExpired = false,
  unsaved = 0,
  dueCards = null,
  onStudy,
}: EditorStatusBarProps) {
  /**
   * An expired sign-in is the one failure retrying cannot fix, so it takes
   * over the whole status control rather than sitting behind it.
   */
  const expired = sync.lastErrorCode === "unauthorized" || sessionExpired;
  /**
   * A failure gets the panel, not the one-liner.
   *
   * The old control retried on click and said so, which is fine exactly once.
   * Every time after that it was a button that reprinted its own sentence with
   * nothing having changed, and no way anywhere in the app to find out why —
   * so the reader's only remaining move was to press it again. The reason and
   * the fix live behind this now, and the retry is one of the things inside.
   */
  const failing =
    sync.conflicts.length > 0 ||
    sync.status === "error" ||
    sync.status === "blocked" ||
    (expired && sync.pendingCount > 0);
  const status =
    unsaved > 0
      ? {
          label: `${unsaved === 1 ? "1 note is" : `${unsaved} notes are`} not saved — trying again`,
          className: "text-[var(--fl-danger)] font-medium",
          dot: "bg-[var(--fl-danger)] animate-pulse",
        }
      : workspace?.isLocal && !failing
        ? // Nothing here is ever pushed, so no word about pushing.
          {
            label: "Saved on this device, not backed up",
            className: "",
            dot: "bg-[var(--fl-ok,#2f9e6e)]",
          }
        : describe(sync, expired, failing);

  // Every autosave would be a constant murmur. Trouble is worth interrupting
  // for, and so is hearing that it is over.
  const trouble = unsaved > 0 || failing;
  const wasTrouble = useRef(false);
  useEffect(() => {
    if (trouble || wasTrouble.current) announce(status.label);
    wasTrouble.current = trouble;
  }, [trouble, status.label]);

  // A fixed height and nothing allowed to wrap: a long path used to push the
  // bar onto two lines and squeeze every label beside it into a column. Clipped
  // sideways only: the sync panel and the menus open upward out of this bar,
  // and `overflow-hidden` cut them off entirely, so clicking did nothing visible.
  return (
    <footer
      data-tour="sync"
      className="flex h-8 min-w-0 shrink-0 items-center gap-3 overflow-x-clip overflow-y-visible whitespace-nowrap px-4 text-[0.7rem] text-[var(--fl-muted)]"
    >
      {failing ? (
        <SyncProblem
          sync={sync}
          expired={expired}
          workspace={workspace}
          label={status.label}
          labelClassName={status.className}
          dot={status.dot}
          onRetry={onSyncNow}
          onSignIn={onSignIn}
          onShowConflicts={onShowConflicts}
          onPropose={onPropose}
          onDiscard={onDiscardChange}
          onShrink={onShrinkChange}
          onLocate={onLocateChange}
        />
      ) : (
        <button
          type="button"
          onClick={onSyncNow}
          title={workspace?.isLocal ? "Kept in this browser, on this device" : "Sync now"}
          className="flex shrink-0 items-center gap-1.5 rounded px-1.5 py-0.5 hover:bg-[var(--fl-elevated)]"
        >
          <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
          <span className={status.className}>{status.label}</span>
        </button>
      )}

      {/* The way out, drawn as a button rather than left as advice inside a
          sentence. Somebody reading "sign in again" in red text has no reason
          to guess that the red text is clickable. */}
      {expired && (
        <button
          type="button"
          onClick={onSignIn}
          className="shrink-0 rounded bg-[var(--fl-accent)] px-2 py-0.5 text-[0.7rem] font-semibold text-[var(--fl-accent-contrast)] transition-colors hover:bg-[var(--fl-accent-hover)]"
        >
          Sign in again
        </button>
      )}

      {dueCards !== null && dueCards > 0 && onStudy && (
        <button
          type="button"
          onClick={onStudy}
          title="Study your flashcards (⌘⇧Y)"
          className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--fl-accent-soft)] px-2 py-0.5 font-medium text-[var(--fl-accent)] transition-colors hover:bg-[var(--fl-accent)] hover:text-[var(--fl-accent-contrast)]"
        >
          <svg
            viewBox="0 0 16 16"
            className="h-3 w-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            aria-hidden="true"
          >
            <path d="M2.75 5.25h8.5v8h-8.5zM5 2.75h8.25v8" />
          </svg>
          {dueCards} {dueCards === 1 ? "card" : "cards"} to study
        </button>
      )}

      {workspace?.isLocal && <span className="hidden truncate sm:inline">Local storage</span>}

      {workspace && !workspace.isLocal && (
        <>
          <Marquee
            text={`${workspace.repo.owner}/${workspace.repo.repo}`}
            className="hidden max-w-[10rem] shrink sm:block"
          />

          {/* The branch is a control now, not a label: writing documentation
              straight onto a repository's default branch is rarely what anyone
              wants, and there was previously no way to see or change it. */}
          <BranchMenu workspace={workspace} onSwitch={onSwitchBranch} />

          <SyncModeMenu
            preference={syncPreference}
            onChange={onSyncModeChange}
            onSyncNow={onSyncNow}
            pendingCount={sync.pendingCount}
          />

          <button
            type="button"
            onClick={onPropose}
            title="Open a pull request for these changes"
            className="hidden shrink-0 rounded px-1.5 py-0.5 transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)] sm:inline"
          >
            Propose changes…
          </button>
        </>
      )}

      {/* Only when the status control is not already saying it: the same
          sentence printed twice across one bar reads as two problems. */}
      {sync.lastError && !failing && (
        <span
          className="ml-auto truncate text-[var(--fl-danger)]"
          title={sync.lastErrorDetail ?? sync.lastError}
        >
          {sync.lastError}
        </span>
      )}

      {notePath && (!sync.lastError || failing) && (
        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-3">
          {/* A set amount of room, scrolling when the path needs more. */}
          <Marquee text={notePath} className="hidden max-w-[28rem] shrink font-mono lg:block" />

          {locked && (
            <span
              title="This note is locked against editing. Unlock it from the header, or with ⌘⇧L."
              className="flex shrink-0 items-center gap-1 rounded-full bg-[var(--fl-accent-soft)] px-2 py-0.5 text-[var(--fl-accent)]"
            >
              <svg
                viewBox="0 0 16 16"
                className="h-3 w-3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="3.5" y="7" width="9" height="6.5" rx="1.4" />
                <path d="M5.75 7V5.2a2.25 2.25 0 0 1 4.5 0V7" />
              </svg>
              Locked
            </span>
          )}

          {localFile && (
            <span
              title={`Saving with ⌘S writes ${localFile} on this computer`}
              className="hidden shrink-0 items-center gap-1 rounded-full bg-[var(--fl-accent-soft)] px-2 py-0.5 text-[var(--fl-accent)] md:inline-flex"
            >
              {localFile}
            </span>
          )}

          {/* Only shown when a source surface is live: rich text has no lines
              to count, and a stale reading is worse than none. */}
          {cursor && (
            <span className="hidden tabular-nums sm:inline">
              Ln {cursor.line}, Col {cursor.column}
            </span>
          )}

          {/* Facts about the bytes on disk. ForkLeaf always writes UTF-8 with
              LF endings, so these are statements rather than settings. */}
          <span className="hidden md:inline">UTF-8</span>
          <span className="hidden md:inline">LF</span>
          <span className="hidden md:inline">Markdown</span>

          <span className="shrink-0 tabular-nums">
            {words.toLocaleString()} {words === 1 ? "word" : "words"}
          </span>
          {checksPaused && (
            <span
              className="shrink-0"
              title="Spelling and glossary underlines are paused in a note this long, to keep typing quick"
            >
              Long note: underlines paused
            </span>
          )}
        </div>
      )}
    </footer>
  );
}

function describe(
  sync: SyncState,
  expired: boolean,
  failing: boolean,
): { label: string; className: string; dot: string } {
  if (sync.conflicts.length > 0) {
    return {
      label: `${sync.conflicts.length} conflict${sync.conflicts.length === 1 ? "" : "s"} — click to resolve`,
      className: "text-[var(--fl-danger)] font-medium",
      dot: "bg-[var(--fl-danger)]",
    };
  }

  switch (sync.status) {
    case "syncing":
      return {
        label: "Saving to GitHub…",
        className: "",
        dot: "bg-[var(--fl-warn)] animate-pulse",
      };

    case "pending":
      return {
        // Naming both halves is the point: nothing has been lost. In manual
        // mode the queue is not a delay to apologise for, it is the setting
        // working, so the wording stops implying something is running late.
        label:
          sync.mode === "manual"
            ? `Saved on this device · ${sync.pendingCount} not backed up`
            : `Saved on this device · backing up ${sync.pendingCount}`,
        className: "",
        dot: "bg-[var(--fl-warn)]",
      };

    case "offline":
      return {
        label: `Offline · ${sync.pendingCount} change${sync.pendingCount === 1 ? "" : "s"} queued`,
        className: "",
        dot: "bg-[var(--fl-muted)]",
      };

    case "error":
      return {
        // The sentence is a summary of something that has to be read in full
        // to be acted on, and this line is too short to hold the full thing —
        // it was arriving on narrow windows cut off mid-word. So the label
        // stops trying: it names the failure and points at where the reason,
        // the fix and the retry all are.
        label: expired
          ? "Not pushed to GitHub — your sign-in expired. Click to fix."
          : `Not pushed to GitHub — ${sync.pendingCount} change${sync.pendingCount === 1 ? "" : "s"} waiting. Click to see why.`,
        className: "text-[var(--fl-danger)] truncate max-w-[420px]",
        dot: "bg-[var(--fl-danger)]",
      };

    case "blocked":
      // The one status that must never be mistaken for progress. These changes
      // have stopped retrying and will not move until somebody asks them to,
      // so the label says what is true and what to do about it.
      return {
        label: expired
          ? `${sync.blockedCount} change${sync.blockedCount === 1 ? "" : "s"} not on GitHub — click to sign in again`
          : `${sync.blockedCount} change${sync.blockedCount === 1 ? "" : "s"} stopped trying — click to see why`,
        className: "text-[var(--fl-danger)] font-medium",
        dot: "bg-[var(--fl-danger)]",
      };

    case "local":
      return {
        label: "Saved on this device, not backed up",
        className: "",
        dot: "bg-[var(--fl-muted)]",
      };

    case "conflict":
      return {
        label: "Conflict",
        className: "text-[var(--fl-danger)]",
        dot: "bg-[var(--fl-danger)]",
      };

    case "idle":
    default:
      if (failing && expired) {
        return {
          label: "Your GitHub sign-in expired. Click to fix.",
          className: "text-[var(--fl-danger)] truncate max-w-[420px]",
          dot: "bg-[var(--fl-danger)]",
        };
      }
      return {
        label: sync.lastSyncedAt
          ? `All changes saved ${relative(sync.lastSyncedAt)}`
          : "All changes saved",
        className: "",
        // Green, where every other state in this bar is accent, warn or
        // danger. "Safely landed" is the one thing the status bar says that
        // is genuinely good news, and it was wearing the same colour as
        // "syncing" — so the state you most want to glance at and trust was
        // the one you had to read the words to identify.
        dot: "bg-[var(--fl-ok)]",
      };
  }
}

function relative(iso: string): string {
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}
