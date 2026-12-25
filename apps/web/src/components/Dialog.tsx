"use client";

import { returnFocus } from "@/lib/focus-return";
import React, { useEffect, useRef, useState } from "react";

export interface DialogProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  /**
   * Holds the window at a fixed height instead of fitting its contents.
   *
   * For dialogs whose tabs differ wildly in size. A window that resizes as you
   * switch between them moves the tabs out from under the cursor and makes the
   * whole page jump, which reads as the app breaking rather than as the
   * content changing.
   */
  steady?: boolean;
  /** Optional line under the title, for orientation. */
  subtitle?: string;
  /**
   * Nearly the whole window, with the content filling it edge to edge. For a
   * view with panes of its own, each scrolling separately, rather than a form.
   */
  full?: boolean;
  /** Offers a "Full window" button, for a view that is better with more room. */
  expandable?: boolean;
}

/**
 * A modal dialog with the accessibility behaviour people expect:
 * Escape closes it, focus is trapped inside while it is open, and focus returns
 * to whatever opened it on close.
 */
export function Dialog({
  title,
  subtitle,
  onClose,
  children,
  wide = false,
  steady = false,
  full = false,
  expandable = false,
}: DialogProps) {
  const [expanded, setExpanded] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  // The latest close handler, read when a key is pressed. Callers usually pass
  // an inline function, which is a new one on every render; with it as the
  // effect's dependency, every re-render of the page behind — a save, a sync —
  // ran the effect again and pulled focus back to the first field, out of
  // whatever was being typed in or pressed.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;

    // Move focus into the dialog so a keyboard user is not left outside it,
    // and specifically onto the field they came here to type in.
    //
    // This used to look for `[autofocus]`, which never matched: React applies
    // `autoFocus` by calling `.focus()` itself and does not leave the attribute
    // in the DOM, so the query returned null on every dialog. Focus then fell
    // through to the first focusable element in the whole panel — the close
    // button in the header, which precedes the content — and the effect below
    // ran after React's own autofocus, so it took focus back off the input.
    //
    // The cost was not just a missing cursor. With the close button focused,
    // Enter dismissed the dialog, so "type a name and press Enter" threw the
    // name away and every folder had to be created with the mouse.
    //
    // So: search the content region only, never the header, and prefer a field
    // over a button. `data-autofocus` is the explicit override, because unlike
    // `autoFocus` it is a real attribute that survives into the DOM.
    const panel = panelRef.current;
    const content = panel?.querySelector<HTMLElement>("[data-dialog-content]") ?? panel;
    const preferred =
      content?.querySelector<HTMLElement>("[data-autofocus]") ??
      content?.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])',
      ) ??
      content?.querySelector<HTMLElement>(
        '[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
    (preferred ?? panel)?.focus();

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }

      if (event.key !== "Tab") return;

      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable || focusable.length === 0) return;

      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;

      // Wrap around rather than letting focus escape to the page behind.
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("keydown", handleKey);
      returnFocus(previouslyFocused.current, panel);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm ${
        expanded ? "p-2" : "p-4"
      }`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`flex w-full flex-col overflow-hidden rounded-2xl border border-[var(--fl-border)] bg-[var(--fl-surface)] shadow-[var(--fl-shadow-lg)] ${
          expanded
            ? "h-full"
            : `max-h-[85vh] ${full ? "h-[90vh] max-w-6xl" : wide ? "max-w-3xl" : "max-w-md"} ${
                steady && !full ? "h-[85vh]" : ""
              }`
        }`}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--fl-border)] px-5 py-3.5">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[var(--fl-text)]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[12.5px] text-[var(--fl-muted)]">{subtitle}</p>}
          </div>
          {expandable && (
            <button
              type="button"
              aria-pressed={expanded}
              onClick={() => setExpanded(!expanded)}
              className="ml-auto shrink-0 rounded-lg border border-[var(--fl-border)] px-2.5 py-1 text-[12px] text-[var(--fl-text)] hover:bg-[var(--fl-elevated)] aria-pressed:border-[var(--fl-accent)] aria-pressed:bg-[var(--fl-accent-soft)]"
            >
              Full window
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            title="Close (Esc)"
            className="-mr-1 shrink-0 rounded-lg p-1.5 text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
          >
            <svg
              viewBox="0 0 16 16"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            >
              <path d="m4 4 8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>

        <div
          data-dialog-content
          className={`min-h-0 flex-1 ${full ? "flex overflow-hidden" : "overflow-y-auto p-5"}`}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
