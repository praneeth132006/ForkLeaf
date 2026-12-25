"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { closedShapes } from "./closed-shapes";

import { readRecents, rememberBlock } from "./block-recents";
import { COMFORTABLE_WIDTH, hiddenTools } from "./toolbar-fit";
import { useOneStop } from "./ui/one-stop";

/**
 * One block-insertion action, expressed twice.
 *
 * Rich text and raw markdown are genuinely different insertion mechanisms —
 * one runs a ProseMirror command, the other splices a string — so each action
 * carries both. Keeping them in a single list is what stops the two views
 * offering different menus, which is exactly the inconsistency that made `/`
 * feel broken in Split view.
 */
export interface InsertAction {
  id: string;
  label: string;
  hint: string;
  icon: React.ReactNode;
  /** Shown directly in the bar rather than inside the "Insert" menu. */
  primary?: boolean;
  /** The heading this sits under in the `/` menu. */
  group?: string;
  /** Extra words that find it in the `/` menu. */
  keywords?: string[];
  /**
   * Markdown the `/` menu types in, for app tools that are text rather than a
   * dialog — a flashcard, a dated to-do. A function is called at the moment it
   * is chosen, so a date in it is that day's.
   */
  insert?: string | (() => string);
}

/** Inline marks the bar can toggle. All of them survive being written to the file. */
export type FormatMark = "bold" | "italic" | "underline" | "strike" | "code" | "highlight";

/** The paragraph-level shapes a block can take. */
export type BlockStyle = "paragraph" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "quote" | "code";

/** Operations on the table around the caret. Rich text only — see below. */
export interface TableCommands {
  addRowBefore: () => void;
  addRowAfter: () => void;
  deleteRow: () => void;
  addColumnBefore: () => void;
  addColumnAfter: () => void;
  deleteColumn: () => void;
  toggleHeaderRow: () => void;
  mergeOrSplit: () => void;
  deleteTable: () => void;
}

/**
 * Everything the bar needs to know about the surface underneath it.
 *
 * Both editing surfaces implement this, which is what lets one toolbar drive
 * rich text and raw markdown without the two drifting apart.
 */
export interface ToolbarSurface {
  kind: "rich" | "source";
  /** Marks under the caret, so the buttons show state rather than guessing. */
  isMarkActive: (mark: FormatMark) => boolean;
  toggleMark: (mark: FormatMark) => void;
  /** The block the caret is in. `null` where the surface cannot tell. */
  blockStyle: BlockStyle | null;
  setBlockStyle: (style: BlockStyle) => void;
  isListActive: (kind: "bullet" | "ordered" | "task") => boolean;
  /**
   * Whether the text under the caret is a link.
   *
   * Optional because raw markdown has no reliable answer: `[a](b)` is text
   * there, and the button would have to guess at the caret's relationship to a
   * pair of brackets.
   */
  isLinkActive?: () => boolean;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  indent: () => void;
  outdent: () => void;
  clearFormatting: () => void;
  /** Present only when the caret is inside a table. */
  table: TableCommands | null;
}

export interface EditorToolbarProps {
  actions: InsertAction[];
  onRun: (id: string) => void;
  surface?: ToolbarSurface;
  disabled?: boolean;
  /** Progress of an image upload, shown at the end of the bar. */
  status?: { busy: boolean; error: string | null } | null;
  onDismissStatus?: () => void;
  /** The app's own control at the end of the bar, such as the view switch. */
  end?: React.ReactNode;
}

const BLOCK_STYLES: { value: BlockStyle; label: string }[] = [
  { value: "paragraph", label: "Normal text" },
  { value: "h1", label: "Heading 1" },
  { value: "h2", label: "Heading 2" },
  { value: "h3", label: "Heading 3" },
  { value: "h4", label: "Heading 4" },
  { value: "h5", label: "Heading 5" },
  { value: "h6", label: "Heading 6" },
  { value: "quote", label: "Quote" },
  { value: "code", label: "Code block" },
];

const MARKS: { mark: FormatMark; label: string; hint: string; render: React.ReactNode }[] = [
  { mark: "bold", label: "Bold", hint: "⌘B", render: <span className="font-bold">B</span> },
  {
    mark: "italic",
    label: "Italic",
    hint: "⌘I",
    render: <span className="font-serif italic">I</span>,
  },
  {
    mark: "underline",
    label: "Underline",
    hint: "⌘U",
    render: <span className="underline underline-offset-2">U</span>,
  },
  {
    mark: "strike",
    label: "Strikethrough",
    hint: "⌘⇧X",
    render: <span className="line-through">S</span>,
  },
  {
    mark: "code",
    label: "Inline code",
    // How to get back out again, which is the part nobody could find: a code
    // span at the end of a line swallowed everything typed after it.
    hint: "⌘E · → to leave",
    render: <span className="font-mono text-[11px]">{"</>"}</span>,
  },
  {
    mark: "highlight",
    label: "Highlight",
    hint: "==text==",
    render: (
      <span className="rounded-sm bg-[var(--fl-warn)]/25 px-0.5 font-medium text-[var(--fl-text)]">
        H
      </span>
    ),
  },
];

/**
 * The editor's formatting bar.
 *
 * Deliberately a full ribbon rather than a couple of buttons and an "Insert"
 * menu. Someone arriving from Word does not know that `/` exists, does not
 * know that `**` means bold, and — reasonably — expects the things they can do
 * to a document to be visible. Everything here is plain Markdown: there are no
 * fonts, no colours and no alignment, because none of those survive being
 * written to a `.md` file, and offering a control that silently does nothing
 * to the saved document would be worse than not offering it.
 */
export function EditorToolbar({
  actions,
  onRun,
  surface,
  disabled = false,
  status,
  onDismissStatus,
  end,
}: EditorToolbarProps) {
  const inTable = surface?.table != null;

  // Actions with their own button in the bar; the rest live under "More".
  const INLINE_IDS = new Set([
    "bullet",
    "ordered",
    "task",
    "link",
    "image",
    "table",
    "divider",
    "diagram",
    "code",
  ]);
  // The bar is only as wide as what is in it, so its own width says nothing
  // about how much room there is. That is the row's, less what never leaves.
  const rowRef = useRef<HTMLDivElement>(null);
  const pinnedRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(COMFORTABLE_WIDTH);
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const measure = () => {
      const kept = (pinnedRef.current?.offsetWidth ?? 0) + (endRef.current?.offsetWidth ?? 0);
      const room = row.clientWidth - kept - ROW_PADDING;
      if (row.clientWidth > 0) setWidth(Math.max(1, Math.min(room, COMFORTABLE_WIDTH)));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    for (const part of [row, pinnedRef.current, endRef.current]) if (part) observer.observe(part);
    return () => observer.disconnect();
  }, []);
  const hidden = hiddenTools(width);
  const barRef = useRef<HTMLDivElement>(null);
  const moveInBar = useOneStop(barRef);

  const moved = surface ? surfaceTools(surface).filter((tool) => hidden.has(tool.action.id)) : [];
  const overflow = [
    ...moved.map((tool) => tool.action),
    ...actions.filter(
      (action) =>
        (!INLINE_IDS.has(action.id) || hidden.has(action.id)) && !BLOCK_ACTION_IDS.has(action.id),
    ),
  ];
  const runOverflow = (id: string) => {
    const tool = moved.find((each) => each.action.id === id);
    if (tool) tool.run();
    else onRun(id);
  };

  const has = (id: string) => !hidden.has(id) && actions.some((action) => action.id === id);

  return (
    <div
      ref={rowRef}
      className="relative z-20 flex shrink-0 flex-col items-center gap-1.5 px-2 pb-2 pt-2"
    >
      {/* One floating bar that never wraps. What does not fit moves into More
          (see toolbar-fit), so nothing is ever off the edge unseen. */}
      <div className={FLOATING}>
        <div
          ref={barRef}
          role="toolbar"
          aria-label="Formatting"
          onKeyDown={moveInBar}
          className="flex min-w-0 items-center"
        >
          <div className="fl-scrollbar-none flex min-w-0 items-center gap-0.5 overflow-x-auto">
            {/* ── History ─────────────────────────────────────────────────── */}
            {surface && (
              <>
                <Button
                  label="Undo"
                  hint="⌘Z"
                  disabled={disabled || !surface.canUndo}
                  onClick={surface.undo}
                >
                  <Glyph d="M3 8h7.5a3 3 0 1 1 0 6H7M3 8l3-3M3 8l3 3" />
                </Button>
                {!hidden.has("redo") && (
                  <Button
                    label="Redo"
                    hint="⌘⇧Z"
                    disabled={disabled || !surface.canRedo}
                    onClick={surface.redo}
                  >
                    <Glyph d={GLYPHS.redo} />
                  </Button>
                )}
                <Divider />
              </>
            )}

            {/* ── Block style ─────────────────────────────────────────────── */}
            {surface && (
              <>
                <label className="sr-only" htmlFor="fl-block-style">
                  Paragraph style
                </label>
                <select
                  id="fl-block-style"
                  value={surface.blockStyle ?? "paragraph"}
                  disabled={disabled}
                  onMouseDown={(event) => event.stopPropagation()}
                  onChange={(event) => surface.setBlockStyle(event.target.value as BlockStyle)}
                  title="Paragraph style"
                  className="h-8 shrink-0 rounded-lg bg-[var(--fl-surface)] px-1.5 text-[13px] text-[var(--fl-text)] transition-colors hover:bg-[var(--fl-elevated)] disabled:opacity-40"
                >
                  {BLOCK_STYLES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <Divider />
              </>
            )}

            {/* ── Inline marks ────────────────────────────────────────────── */}
            {surface &&
              MARKS.filter((item) => !hidden.has(MARK_IDS[item.mark])).map((item) => (
                <Button
                  key={item.mark}
                  label={item.label}
                  hint={item.hint}
                  pressed={surface.isMarkActive(item.mark)}
                  disabled={disabled}
                  onClick={() => surface.toggleMark(item.mark)}
                >
                  {item.render}
                </Button>
              ))}

            {surface && !hidden.has("clear") && (
              <Button
                label="Clear formatting"
                hint="Back to plain text"
                disabled={disabled}
                onClick={surface.clearFormatting}
              >
                <Glyph d={GLYPHS.clear} />
              </Button>
            )}

            <Divider />

            {/* ── Lists ───────────────────────────────────────────────────── */}
            {has("bullet") && (
              <Button
                label="Bulleted list"
                pressed={surface?.isListActive("bullet") ?? false}
                disabled={disabled}
                onClick={() => onRun("bullet")}
              >
                <Glyph d="M3.25 4h.01M3.25 8h.01M3.25 12h.01M6.5 4h6.5M6.5 8h6.5M6.5 12h6.5" />
              </Button>
            )}
            {has("ordered") && (
              <Button
                label="Numbered list"
                pressed={surface?.isListActive("ordered") ?? false}
                disabled={disabled}
                onClick={() => onRun("ordered")}
              >
                <Text>1.</Text>
              </Button>
            )}
            {has("task") && (
              <Button
                label="To-do list"
                pressed={surface?.isListActive("task") ?? false}
                disabled={disabled}
                onClick={() => onRun("task")}
              >
                <Glyph d="M2.5 4.5h4v4h-4zM3.5 6.5l1 1 2-2.5M9 6.5h5M2.5 11.5h4M9 11.5h5" />
              </Button>
            )}

            {surface && !hidden.has("indent") && (
              <>
                <Button label="Decrease indent" disabled={disabled} onClick={surface.outdent}>
                  <Glyph d={GLYPHS.outdent} />
                </Button>
                <Button
                  label="Increase indent"
                  hint="Tab"
                  disabled={disabled}
                  onClick={surface.indent}
                >
                  <Glyph d={GLYPHS.indent} />
                </Button>
              </>
            )}

            <Divider />

            {/* ── Insert ──────────────────────────────────────────────────── */}
            {has("link") && (
              <Button
                label="Link"
                hint="⌘K in the document · → to leave"
                pressed={surface?.isLinkActive?.() ?? false}
                disabled={disabled}
                onClick={() => onRun("link")}
              >
                <Glyph d="M6.5 9.5 9.5 6.5M6 4.5 7.5 3a2.8 2.8 0 0 1 4 4l-1.5 1.5M10 11.5 8.5 13a2.8 2.8 0 0 1-4-4L6 7.5" />
              </Button>
            )}
            {has("image") && (
              <Button
                label="Image"
                hint="Upload, or paste one straight into the note"
                disabled={disabled}
                onClick={() => onRun("image")}
              >
                <Glyph d="M2.5 3.5h11v9h-11zM2.5 10l3-3 3 3 2-2 2.5 2.5M10 6h.01" />
              </Button>
            )}
            {has("table") && (
              <Button
                label="Table"
                pressed={inTable}
                disabled={disabled}
                onClick={() => onRun("table")}
              >
                <Glyph d="M2.5 3.5h11v9h-11zM2.5 6.5h11M6 6.5v6M10 6.5v6" />
              </Button>
            )}
            {has("code") && (
              <Button label="Code block" disabled={disabled} onClick={() => onRun("code")}>
                <Text>{"</>"}</Text>
              </Button>
            )}
            {has("divider") && (
              <Button label="Divider" disabled={disabled} onClick={() => onRun("divider")}>
                <Glyph d="M2.5 8h11" />
              </Button>
            )}
            {has("diagram") && (
              <Button
                label="Diagram"
                hint="Flowchart, sequence, ERD, Gantt and more"
                disabled={disabled}
                onClick={() => onRun("diagram")}
                wide
              >
                <Glyph d="M3 3h4v4H3zM9 9h4v4H9zM5 7v2h4M11 3h2M11 5h2" />
                <span className="text-[12.5px] font-medium">Diagram</span>
              </Button>
            )}
          </div>

          {/* ── Status and hint ─────────────────────────────────────────── */}
          {/* Outside the scroller: it is a label, not a control, and it should
            not slide away when the ribbon is scrolled. */}
          <div ref={pinnedRef} className="flex shrink-0 items-center gap-2">
            {/* Pinned rather than scrolled, because `overflow-x-auto` clips an
              absolutely positioned child: inside the strip this menu would
              open into a hidden box. Pinned it is also always reachable,
              which is what you want of the control holding everything the
              ribbon had no room for. */}
            {overflow.length > 0 && (
              <OverflowMenu actions={overflow} onRun={runOverflow} disabled={disabled} />
            )}
            {status?.busy && (
              <span className="text-[12px] text-[var(--fl-muted)]" role="status">
                Adding image…
              </span>
            )}
          </div>
        </div>
        {end && (
          <div ref={endRef} className="shrink-0">
            {end}
          </div>
        )}
      </div>

      {/* ── Table row, only while the caret is in one ──────────────────── */}
      {surface?.table && (
        <div className="flex max-w-full flex-wrap items-center justify-center gap-0.5 rounded-2xl border border-[var(--fl-border)] bg-[var(--fl-surface)] px-1.5 py-1">
          <span className="px-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--fl-muted)]">
            Table
          </span>
          <TableButton onClick={surface.table.addRowBefore}>Row above</TableButton>
          <TableButton onClick={surface.table.addRowAfter}>Row below</TableButton>
          <TableButton onClick={surface.table.deleteRow}>Delete row</TableButton>
          <Divider />
          <TableButton onClick={surface.table.addColumnBefore}>Column left</TableButton>
          <TableButton onClick={surface.table.addColumnAfter}>Column right</TableButton>
          <TableButton onClick={surface.table.deleteColumn}>Delete column</TableButton>
          <Divider />
          <TableButton onClick={surface.table.toggleHeaderRow}>Header row</TableButton>
          <TableButton onClick={surface.table.mergeOrSplit}>Merge / split</TableButton>
          <TableButton onClick={surface.table.deleteTable} destructive>
            Delete table
          </TableButton>
        </div>
      )}

      {/* ── Whatever just went wrong ───────────────────────────────────── */}
      {status?.error && (
        <div
          role="alert"
          className="flex max-w-full items-center gap-2 rounded-xl border border-[var(--fl-danger)]/30 bg-[var(--fl-danger)]/8 px-3 py-1.5 text-[12.5px] text-[var(--fl-danger)]"
        >
          <span className="flex-1">{status.error}</span>
          {onDismissStatus && (
            <button type="button" onClick={onDismissStatus} aria-label="Dismiss" className="px-1">
              ✕
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** The bar's surface: lifted off the page, and as wide as what is in it. */
export const FLOATING =
  "flex w-fit max-w-full items-center gap-1.5 rounded-[18px] border border-[var(--fl-border)] bg-[var(--fl-surface)] p-1.5 shadow-[var(--fl-shadow-lg)]";

/** The row's own padding, the bar's, its border and the gap before `end`. */
const ROW_PADDING = 36;

const GLYPHS = {
  redo: "M13 8H5.5a3 3 0 1 0 0 6H9M13 8l-3-3M13 8l-3 3",
  clear: "M6 3h7M9.5 3 7 13M4 13h5M11.5 10.5l3 3M14.5 10.5l-3 3",
  outdent: "M7 4h7M7 8h7M7 12h7M4.5 6 2.5 8l2 2",
  indent: "M7 4h7M7 8h7M7 12h7M2.5 6l2 2-2 2",
};

const MARK_IDS: Record<FormatMark, string> = {
  bold: "bold",
  italic: "italic",
  underline: "underline",
  strike: "strike",
  code: "inline-code",
  highlight: "highlight",
};

/** The bar's own buttons, as rows for More when there is no room for them. */
function surfaceTools(surface: ToolbarSurface): { action: InsertAction; run: () => void }[] {
  const tool = (
    id: string,
    label: string,
    hint: string,
    icon: React.ReactNode,
    run: () => void,
  ) => ({
    action: { id, label, hint, icon },
    run,
  });
  return [
    ...MARKS.map((item) =>
      tool(MARK_IDS[item.mark], item.label, item.hint, item.render, () =>
        surface.toggleMark(item.mark),
      ),
    ),
    tool("indent", "Increase indent", "Tab", <Glyph d={GLYPHS.indent} />, surface.indent),
    tool("outdent", "Decrease indent", "⇧Tab", <Glyph d={GLYPHS.outdent} />, surface.outdent),
    tool("redo", "Redo", "⌘⇧Z", <Glyph d={GLYPHS.redo} />, surface.redo),
    tool(
      "clear",
      "Clear formatting",
      "Back to plain text",
      <Glyph d={GLYPHS.clear} />,
      surface.clearFormatting,
    ),
  ];
}

/** Ids the paragraph-style dropdown owns, so they are not repeated as buttons. */
const BLOCK_ACTION_IDS = new Set([
  "paragraph",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "quote",
  "bold",
  "italic",
  "underline",
  "strike",
  "inline-code",
]);

// ─── Pieces ─────────────────────────────────────────────────────────────────

/** A row in the blocks menu: an action, and the group heading above it when
 *  it is the first of its group. */
export interface BlockRow {
  action: InsertAction;
  heading?: string;
}

/**
 * The menu's contents, in the order they are shown.
 *
 * Searching flattens the groups: once you have typed, "which section is this
 * in" is no longer the question you are asking, and headings between two
 * matches only add distance between them. Matching is a plain substring over
 * label, hint and the action's own keywords, so "card" finds the flashcard
 * block by name and the deck block by its description.
 */
export function buildRows(actions: InsertAction[], recents: string[], query: string): BlockRow[] {
  const needle = query.trim().toLowerCase();

  if (needle) {
    const matches = actions.filter((action) =>
      [action.label, action.hint, ...(action.keywords ?? [])]
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
    // A label match is what you meant; a hint match is a lucky find. Showing
    // the first group first is the difference between "search works" and
    // "search returns things".
    const byLabel = matches.filter((action) => action.label.toLowerCase().includes(needle));
    const rest = matches.filter((action) => !action.label.toLowerCase().includes(needle));
    return [...byLabel, ...rest].map((action) => ({ action }));
  }

  const recent = recents
    .map((id) => actions.find((action) => action.id === id))
    .filter((action): action is InsertAction => action !== undefined);
  const recentIds = new Set(recent.map((action) => action.id));
  const others = actions.filter((action) => !recentIds.has(action.id));

  // With nothing recent there is only one list, and a heading over the whole
  // menu saying "All blocks" tells you nothing you could not see.
  if (recent.length === 0) return others.map((action) => ({ action }));

  return [
    ...recent.map((action, index) => ({
      action,
      heading: index === 0 ? "Recent" : undefined,
    })),
    ...others.map((action, index) => ({
      action,
      heading: index === 0 ? "All blocks" : undefined,
    })),
  ];
}

/** Keeps the keyboard's row on screen as it moves past either edge. */
function scrollIntoView(node: HTMLButtonElement | null) {
  node?.scrollIntoView?.({ block: "nearest" });
}

function OverflowMenu({
  actions,
  onRun,
  disabled,
}: {
  actions: InsertAction[];
  onRun: (id: string) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [recents, setRecents] = useState<string[]>([]);
  // Which row the keyboard is on. Index into `rows` below, so it survives the
  // list changing shape as you type.
  const [cursor, setCursor] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // How much room the menu has below the button, and how much above. The
  // button sits in a toolbar that can be anywhere down the window — docked at
  // the top on desktop, but pushed down the screen on a short viewport — so a
  // menu that always drops downwards runs off the bottom and takes its last
  // few blocks with it.
  const [room, setRoom] = useState<{ below: number; above: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const measure = () => {
      const button = ref.current?.getBoundingClientRect();
      if (!button) return;
      const GAP = 12; // breathing room against the window edge
      setRoom({
        below: window.innerHeight - button.bottom - GAP,
        above: button.top - GAP,
      });
    };
    measure();

    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        // Put the caret back where it was. Escaping into nowhere is how a
        // keyboard user loses their place in the document.
        ref.current?.querySelector("button")?.focus();
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", measure);
    // The toolbar moves with the page on a short window, so a scroll changes
    // the answer as much as a resize does.
    window.addEventListener("scroll", measure, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open]);

  // Drop down by default; flip up only when below is genuinely cramped and
  // above is roomier, so the menu does not jump about for a few pixels.
  const MIN_DROP = 220;
  const flipUp = room !== null && room.below < MIN_DROP && room.above > room.below;
  const maxHeight = Math.max(160, flipUp ? (room?.above ?? 320) : (room?.below ?? 320));

  const rows = useMemo(() => buildRows(actions, recents, query), [actions, recents, query]);
  // The list shrinks as you type; a cursor left pointing past the end would
  // make Enter do nothing.
  const active = rows.length === 0 ? -1 : Math.min(cursor, rows.length - 1);

  const choose = (id: string) => {
    setOpen(false);
    setRecents(rememberBlock(id));
    onRun(id);
  };

  const onMenuKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (rows.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      // Wraps, because a list this short is faster to cycle than to reverse.
      setCursor((value) => (Math.min(value, rows.length - 1) + step + rows.length) % rows.length);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      setCursor(event.key === "Home" ? 0 : rows.length - 1);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const row = rows[active];
      if (row) choose(row.action.id);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <Button
        label="More blocks"
        pressed={open}
        disabled={disabled}
        onClick={() => {
          // Opening is a fresh start: last time's search text would otherwise
          // hide most of the menu from someone who has forgotten they typed
          // it. Done here rather than in an effect on `open`, which would set
          // state during render and cascade.
          if (!open) {
            setQuery("");
            setCursor(0);
            setRecents(readRecents());
          }
          setOpen((value) => !value);
        }}
      >
        <Glyph d="M8 3.5v9M3.5 8h9" />
      </Button>

      {open && (
        <div
          data-popup=""
          style={{ maxHeight }}
          // Anchored to the button's right edge, not its left: this button is
          // pinned at the end of the toolbar, so a menu opening rightwards
          // slides under the side panel. Opening leftwards it lands over the
          // note, where there is room.
          //
          // The width is set by the longest hint rather than guessed. At 16rem
          // every one of these blocks was cut mid-sentence — several had their
          // *label* cut too, which is the one thing a menu has to say.
          className={`absolute right-0 z-50 flex w-[22rem] max-w-[calc(100vw-1.5rem)] flex-col overflow-hidden rounded-xl border border-[var(--fl-border)] bg-[var(--fl-surface)] shadow-[var(--fl-shadow-lg)] ${
            flipUp ? "bottom-full mb-1" : "top-full mt-1"
          }`}
          onKeyDown={onMenuKeyDown}
        >
          {/* The search box holds focus for the whole menu: arrows and Enter
              are handled here, so you can keep typing to narrow while moving
              the selection. A roving focus across thirty buttons would mean
              Tab-tab-tab, which is the behaviour this replaces. */}
          <div className="border-b border-[var(--fl-border)] p-1.5">
            <input
              ref={searchRef}
              type="text"
              // Focused on mount by React, not by a frame callback: a browser
              // throttles `requestAnimationFrame` in a tab that is not in
              // front, so a menu opened in a background tab never got its
              // focus and the keyboard went nowhere.
              autoFocus
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setCursor(0);
              }}
              placeholder="Search blocks…"
              aria-label="Search blocks"
              role="combobox"
              aria-expanded
              aria-controls="fl-blocks-list"
              aria-activedescendant={
                active >= 0 ? `fl-block-${rows[active]!.action.id}` : undefined
              }
              className="w-full rounded-lg bg-[var(--fl-bg)] px-2.5 py-1.5 text-[13px] text-[var(--fl-text)] outline-none placeholder:text-[var(--fl-muted)] focus:ring-1 focus:ring-[var(--fl-border)]"
            />
          </div>

          <div
            id="fl-blocks-list"
            role="listbox"
            aria-label="Blocks"
            ref={listRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1"
          >
            {rows.length === 0 && (
              <p className="px-2 py-6 text-center text-[12.5px] text-[var(--fl-muted)]">
                No block matches “{query}”.
              </p>
            )}

            {rows.map((row, index) => (
              <React.Fragment key={row.action.id}>
                {row.heading && (
                  <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--fl-muted)]">
                    {row.heading}
                  </p>
                )}
                <button
                  id={`fl-block-${row.action.id}`}
                  type="button"
                  role="option"
                  aria-selected={index === active}
                  tabIndex={-1}
                  ref={index === active ? scrollIntoView : undefined}
                  onClick={() => choose(row.action.id)}
                  // Tracks the pointer so the highlight never disagrees with
                  // what a click would do.
                  onMouseMove={() => setCursor(index)}
                  className={`flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left transition-colors ${
                    index === active ? "bg-[var(--fl-elevated)]" : ""
                  }`}
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--fl-border)] bg-[var(--fl-bg)] text-[var(--fl-muted)]">
                    {row.action.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium leading-snug text-[var(--fl-text)]">
                      {row.action.label}
                    </span>
                    {/* Wraps rather than truncates. These hints are the whole
                        reason the menu carries them: "Share this note's cards
                        as a pu…" tells you nothing you could act on. */}
                    <span className="mt-0.5 block text-[11.5px] leading-snug text-[var(--fl-muted)]">
                      {row.action.hint}
                    </span>
                  </span>
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function Button({
  label,
  hint,
  onClick,
  children,
  pressed = false,
  disabled = false,
  wide = false,
}: {
  label: string;
  hint?: string;
  onClick: () => void;
  children: React.ReactNode;
  pressed?: boolean;
  disabled?: boolean;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      title={hint ? `${label} — ${hint}` : label}
      aria-label={label}
      aria-pressed={pressed}
      disabled={disabled}
      // Keeps the caret where it is: a toolbar that steals focus applies the
      // command in the wrong place, or to nothing at all.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg text-[var(--fl-muted)] transition-colors pointer-coarse:h-11 hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)] disabled:pointer-events-none disabled:opacity-40 ${
        wide ? "px-2.5" : "w-8 pointer-coarse:w-11"
      } ${pressed ? "bg-[var(--fl-accent-soft)] text-[var(--fl-accent)]" : ""}`}
    >
      {children}
    </button>
  );
}

function TableButton({
  onClick,
  children,
  destructive = false,
}: {
  onClick: () => void;
  children: React.ReactNode;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`rounded-md px-2 py-1 text-[12px] transition-colors hover:bg-[var(--fl-elevated)] ${
        destructive
          ? "text-[var(--fl-danger)]"
          : "text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
      }`}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-[var(--fl-border)]" />;
}

function Glyph({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path className="fl-tint" d={closedShapes(d)} stroke="none" />
      <path d={d} />
    </svg>
  );
}

function Text({ children }: { children: React.ReactNode }) {
  return (
    <span aria-hidden="true" className="text-[11px] font-semibold leading-none">
      {children}
    </span>
  );
}
