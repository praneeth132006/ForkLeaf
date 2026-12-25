"use client";

import type { QueryBridge } from "./extensions/QueryResult";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/core";
import type { EditorViewMode, NoteFrontmatter } from "@forkleaf/types";
import { WysiwygEditor } from "./WysiwygEditor";
import { SourceEditor, type CursorPosition, type SourceEditorHandle } from "./SourceEditor";
import { Preview } from "./Preview";
import {
  EditorToolbar,
  FLOATING,
  type BlockStyle,
  type FormatMark,
  type TableCommands,
  type ToolbarSurface,
} from "./EditorToolbar";
import { insertActionsFor, runRichAction, runSourceAction } from "./insert-actions";
import { isolateCurrentLine } from "./isolate-line";
import { ImageDialog } from "./ui/ImageDialog";
import { LinkDialog } from "./ui/LinkDialog";
import type { InsertAction } from "./EditorToolbar";
import type { ImageBridge } from "./images";
import type { LinkBridge } from "./links";
import type { FlashcardBridge } from "./extensions/FlashcardBlock";
import type { CanvasBridge } from "./extensions/CanvasBlock";
import type { ReadingBridge } from "./extensions/ReadingBlock";
import type { CourseBridge } from "./extensions/CourseBlock";
import type { DeckBridge } from "./extensions/DeckBlock";
import type { ClaimBridge } from "./extensions/ClaimChecker";
import type { SpellBridge } from "./spelling";
import type { GlossaryBridge } from "./extensions/Glossary";
import type { RunBridge } from "./extensions/CodeBlock";
import type { SavePicture } from "./extensions/MermaidBlock";
import type { LiveCodeBridge } from "./extensions/LiveCodeBlock";

export interface MarkdownEditorProps {
  /** Given the properties of a whole note pasted at the top of this one. */
  onProperties?: (found: NoteFrontmatter) => void;
  /**
   * Actions the app adds to the "/" menu and the toolbar.
   *
   * The editor shows them and reports which was chosen; it does not know how
   * to run them. That is the point — linking a repository file needs the
   * repository, which is not the editor's to have.
   */
  extraActions?: InsertAction[];
  /** Told which app-supplied action was chosen. */
  onExtraAction?: (id: string) => void;
  /**
   * The app's tools for the `/` menu only — flashcards, voice notes, views.
   *
   * Kept out of the toolbar's Insert menu, which is for putting things into the
   * text; the `/` menu is where people look for everything. A chosen tool is
   * reported through `onExtraAction`, or typed in when it carries `insert`.
   */
  slashTools?: InsertAction[];
  /** Told which blocks the view in use can insert. */
  onBlocks?: (blocks: InsertAction[]) => void;
  /** Filled with a way to insert a block by id, for a menu outside the editor. */
  runActionRef?: React.RefObject<((id: string) => void) | null>;
  value: string;
  onChange: (markdown: string) => void;
  mode: EditorViewMode;
  onModeChange?: (mode: EditorViewMode) => void;
  /** Omit to follow the app's current theme. */
  theme?: "light" | "dark";
  placeholder?: string;
  className?: string;
  /** Hides the built-in mode switcher when the app renders its own. */
  hideModeSwitcher?: boolean;
  /** The app's own control at the end of the toolbar. It stays when a locked
   *  note takes the formatting buttons away. */
  toolbarEnd?: React.ReactNode;
  /** Hides the insert toolbar, for embedded or read-mostly surfaces. */
  hideToolbar?: boolean;
  /**
   * Reports the caret's line and column, for a status bar.
   *
   * Only the markdown source surface has a meaningful line and column — in
   * rich text the document is a node tree and "line 12" would be a fiction —
   * so this stays silent in wysiwyg mode rather than inventing a number.
   */
  onCursorChange?: (position: CursorPosition | null) => void;
  /**
   * A 1-based line to bring into view, in the source and split views.
   *
   * For following something outside the editor. Rich text has no lines to
   * scroll to — the same note is a tree of nodes there — so it is ignored, and
   * the feature that uses this says so rather than pretending otherwise.
   */
  revealLine?: number | null;
  /** Where images pasted, dropped or picked in this note are stored. */
  images?: ImageBridge;
  /** Shown under "Add an image" — usually where the file will be committed. */
  imageDestination?: string;
  /** How `[[wikilinks]]` resolve, and what clicking one does. */
  links?: LinkBridge;
  /** How a flashcard in the note learns its schedule, and is graded in place. */
  flashcards?: FlashcardBridge;
  /** The notes a canvas in the note can place, and how it opens one. */
  canvas?: CanvasBridge;
  /** Today's highlights to reread, for a spaced-reading block in the note. */
  reading?: ReadingBridge;
  /** A folder's notes as lessons, for a course block in the note. */
  course?: CourseBridge;
  /** Sharing this note's cards as a deck, and copying decks others shared. */
  deck?: DeckBridge;
  /** Underlines claims nothing in the notebook backs, while it is on for the note. */
  claims?: ClaimBridge;
  /** Underlines misspelt words and offers corrections, in every view. */
  spelling?: SpellBridge;
  /** Terms the notebook defines, with their definitions on hover, in rich text. */
  glossary?: GlossaryBridge;
  /** Reads repositories, for live code blocks. */
  liveCode?: LiveCodeBridge;
  /** Whether code blocks can run here, and how to sign in when they cannot. */
  runner?: RunBridge;
  /** Answers ```dataview blocks from the notes. */
  query?: QueryBridge;
  /** Saves a diagram as a picture. */
  savePicture?: SavePicture;
  /**
   * Makes the note readable but not writable, in every mode at once.
   *
   * One flag rather than three, because a lock that holds in rich text and not
   * in the source view is not a lock — and switching mode is one click. It
   * takes the formatting bar away as well as the caret: a toolbar button is a
   * programmatic edit, which no amount of read-only state on the surface
   * itself would stop.
   */
  readOnly?: boolean;
}

/**
 * What to call each built-in action in the "just added" note.
 *
 * Only the ones that add something. Toggling bold or turning a line into a
 * heading changes the document too, but "Bold added — Undo" is noise over a
 * keystroke nobody needed reassuring about; the note is for the blocks that
 * arrive as a lump you might not have meant.
 */
const LABELS: Record<string, string> = {
  table: "Table",
  code: "Code block",
  divider: "Divider",
  image: "Image",
  youtube: "Video",
  footnote: "Footnote",
  frontmatter: "Front matter",
  bullet: "Bulleted list",
  ordered: "Numbered list",
  task: "To-do list",
};

const MODES: { value: EditorViewMode; label: string; hint: string }[] = [
  { value: "wysiwyg", label: "Rich text", hint: "Format as you type" },
  { value: "split", label: "Split", hint: "Markdown source beside a live preview" },
  { value: "source", label: "Source", hint: "Raw markdown only" },
];

/**
 * The note editor, in whichever mode the user prefers for this document.
 *
 * The three modes are views over the same markdown string, so switching never
 * transforms or reformats the file — which matters when the file is a real
 * commit in the user's own repository.
 *
 * The formatting bar sits above all three and dispatches to whichever surface
 * is live, so "make this bold" or "insert a diagram" is the same button
 * whether you are in rich text or staring at raw markdown.
 */
export function MarkdownEditor({
  extraActions,
  onExtraAction,
  slashTools,
  onBlocks,
  runActionRef,
  value,
  onChange,
  onProperties,
  mode,
  onModeChange,
  theme,
  placeholder,
  className,
  hideModeSwitcher = false,
  hideToolbar = false,
  toolbarEnd,
  onCursorChange,
  revealLine = null,
  images,
  imageDestination,
  links,
  flashcards,
  canvas,
  reading,
  course,
  deck,
  claims,
  spelling,
  glossary,
  liveCode,
  runner,
  query,
  savePicture,
  readOnly = false,
}: MarkdownEditorProps) {
  // Split view: the divider position, as a percentage of the container width.
  const [splitRatio, setSplitRatio] = useState(50);
  const [dragging, setDragging] = useState(false);

  // The live surfaces, so the toolbar can act on whichever one is mounted.
  const [tiptap, setTiptap] = useState<Editor | null>(null);
  const sourceHandle = useRef<SourceEditorHandle | null>(null);
  // Re-render when the rich editor's marks change, so the B/I/S buttons show
  // the state of the text under the caret rather than a stale one.
  /**
   * Bumped whenever the rich editor's toolbar-visible state changes.
   *
   * The value is used, not just the setter: it is a dependency of the memo
   * that builds the toolbar's surface below. Discarding it meant the memo had
   * nothing that changed when the caret moved, so it kept handing back the
   * surface built at mount — the block dropdown was stuck on whatever the
   * caret started in (a new note starts on its `#` title, hence a permanent
   * "Heading 1"), and choosing that same entry fired no change event, so the
   * dropdown appeared to do nothing at all.
   */
  const [richTick, forceRender] = useState(0);
  // Where the caret is in the source surface. Held here as well as reported
  // upwards because the toolbar's paragraph-style dropdown reads the line the
  // caret is on, and has to be redrawn when it moves.
  const [sourceCursor, setSourceCursor] = useState<CursorPosition | null>(null);

  const [imageOpen, setImageOpen] = useState(false);
  const [linkRequest, setLinkRequest] = useState<{ text: string; url: string } | null>(null);
  const [imageStatus, setImageStatus] = useState<{ busy: boolean; error: string | null } | null>(
    null,
  );

  const handleTiptapReady = useCallback((editor: Editor | null) => {
    setTiptap(editor);
  }, []);

  const isRich = mode === "wysiwyg";

  // Rich text has no source surface to report from, so the status bar is told
  // to drop the reading rather than keep showing where the caret used to be.
  useEffect(() => {
    if (isRich) {
      onCursorChange?.(null);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- dropping a reading the mode switch made stale.
      setSourceCursor(null);
    }
  }, [isRich, onCursorChange]);

  const handleCursor = useCallback(
    (position: CursorPosition) => {
      setSourceCursor(position);
      onCursorChange?.(position);
    },
    [onCursorChange],
  );

  // Keep the toolbar's active states honest.
  //
  // Subscribing here rather than in the ready callback means the listeners are
  // removed again when the editor goes away; registering them inside a callback
  // the child may call more than once leaked a listener each time.
  //
  // Re-rendering on every transaction also fed back on itself: a render can
  // dispatch a transaction of its own, which re-rendered, which dispatched —
  // React eventually gave up with "Maximum update depth exceeded". So compare
  // the state the toolbar actually shows and only re-render when it differs,
  // which is both loop-free and far less work while typing.
  useEffect(() => {
    if (!tiptap) return;

    let previous = signatureOf(tiptap);

    const check = () => {
      const next = signatureOf(tiptap);
      if (next === previous) return;
      previous = next;
      forceRender((n) => n + 1);
    };

    tiptap.on("selectionUpdate", check);
    tiptap.on("transaction", check);

    return () => {
      tiptap.off("selectionUpdate", check);
      tiptap.off("transaction", check);
    };
  }, [tiptap]);

  const handleDrag = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const container = event.currentTarget.parentElement;
    if (!container) return;

    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);

    const onMove = (moveEvent: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const ratio = ((moveEvent.clientX - rect.left) / rect.width) * 100;
      // Clamped so neither pane can be dragged shut.
      setSplitRatio(Math.min(80, Math.max(20, ratio)));
    };

    const onUp = () => {
      setDragging(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }, []);

  // ── Images ──────────────────────────────────────────────────────────────

  const canUpload = Boolean(images?.upload);

  /** Puts an already-stored image into whichever surface is live. */
  const insertImageSrc = useCallback(
    (src: string, alt: string) => {
      if (isRich) {
        if (tiptap) tiptap.chain().focus().setImage({ src, alt }).run();
      } else {
        {
          const chosen = sourceHandle.current?.selection() ?? "";
          sourceHandle.current?.insertAtCursor(`${chosen}![${alt}](${src})`);
        }
      }
    },
    [isRich, tiptap],
  );

  const uploadAndInsert = useCallback(
    async (file: File, alt: string) => {
      if (!images?.upload) throw new Error("There is nowhere to store this image yet.");
      const src = await images.upload(file);
      insertImageSrc(src, alt || file.name.replace(/\.[^.]+$/, ""));
    },
    [images, insertImageSrc],
  );

  /** Paste and drop in the raw-markdown surface. */
  const handleSourceImages = useCallback(
    (files: File[], insert: (markdown: string) => void) => {
      if (!images?.upload) return;

      setImageStatus({ busy: true, error: null });
      void (async () => {
        try {
          for (const file of files) {
            const src = await images.upload!(file);
            insert(`![${file.name.replace(/\.[^.]+$/, "")}](${src})\n`);
          }
          setImageStatus({ busy: false, error: null });
        } catch (error) {
          setImageStatus({
            busy: false,
            error: error instanceof Error ? error.message : "That image could not be added.",
          });
        }
      })();
    },
    [images],
  );

  // ── "Just added X — Undo" ───────────────────────────────────────────────

  /**
   * A note offering to take back the block that was just added.
   *
   * Armed rather than shown, and only kept if the document actually changed.
   * Half of these actions open a dialog — an image upload, a link, a diagram —
   * and at the moment the button is pressed nothing has been inserted at all.
   * Announcing "Image added" over an empty dialog, with an Undo that would
   * take back whatever the person last typed instead, is worse than staying
   * quiet. So the note is armed with the document as it stands, and shown
   * only once the document has genuinely changed.
   */
  const [undoNote, setUndoNote] = useState<string | null>(null);
  const armed = useRef<{ label: string; before: string; at: number } | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;

  const armUndoNote = useCallback((label: string) => {
    armed.current = { label, before: valueRef.current, at: Date.now() };
  }, []);

  useEffect(() => {
    const pending = armed.current;
    if (!pending) return;
    if (value === pending.before) return;

    armed.current = null;
    // A change arriving long after the button was pressed is the person
    // typing, not the action landing.
    const WINDOW_MS = 2000;
    if (Date.now() - pending.at > WINDOW_MS) return;
    setUndoNote(pending.label);
  }, [value]);

  // The note is a courtesy, not an alert: it should go away on its own.
  useEffect(() => {
    if (!undoNote) return;
    const timer = setTimeout(() => setUndoNote(null), 6000);
    return () => clearTimeout(timer);
  }, [undoNote]);

  // ── Running an action ───────────────────────────────────────────────────

  const onExtraRef = useRef(onExtraAction);
  onExtraRef.current = onExtraAction;

  const actionContext = useMemo(
    () => ({
      requestImage: () => setImageOpen(true),
      requestLink: () => {
        if (isRich && tiptap) {
          const { from, to } = tiptap.state.selection;
          setLinkRequest({
            text: tiptap.state.doc.textBetween(from, to, " "),
            url: (tiptap.getAttributes("link").href as string) ?? "",
          });
        } else {
          setLinkRequest({ text: sourceHandle.current?.selection() ?? "", url: "" });
        }
      },
      extras: [...(extraActions ?? []), ...(slashTools ?? [])],
      // A moment later, once the app has the note without the typed "/pull": a
      // tool that rewrites the note would otherwise put it back.
      runExtra: (id: string) => {
        setTimeout(() => onExtraRef.current?.(id), 0);
      },
    }),
    [isRich, tiptap, extraActions, slashTools],
  );

  const runAction = useCallback(
    (id: string) => {
      // Arm the "just added" note *before* running, so the check below has
      // the document as it was. See `armUndoNote` for why this is armed
      // rather than simply shown.
      const label =
        [...(extraActions ?? []), ...(slashTools ?? [])].find((action) => action.id === id)
          ?.label ?? LABELS[id];
      if (label) armUndoNote(label);

      // An app-supplied action is the app's to run; the editor only knows it
      // was chosen.
      if (extraActions?.some((action) => action.id === id)) {
        onExtraAction?.(id);
        return;
      }

      if (isRich) {
        if (tiptap) runRichAction(tiptap, id, actionContext);
      } else {
        runSourceAction(sourceHandle.current, id, actionContext);
      }
    },
    [isRich, tiptap, actionContext, extraActions, slashTools, onExtraAction, armUndoNote],
  );

  useEffect(() => {
    onBlocks?.(insertActionsFor(isRich ? "rich" : "source"));
  }, [onBlocks, isRich]);

  useEffect(() => {
    if (!runActionRef) return;
    runActionRef.current = runAction;
    return () => {
      runActionRef.current = null;
    };
  }, [runActionRef, runAction]);

  const applyLink = useCallback(
    (url: string, text: string) => {
      const label = text || url;
      // Re-armed here rather than relying on the arming done when the button
      // was pressed: a dialog takes longer to fill in than the window above
      // allows, and this is the moment the document actually changes.
      armUndoNote("Link");

      if (isRich && tiptap) {
        // Replacing the text as well as the mark means editing a link's label
        // in the dialog actually changes the document, rather than silently
        // only changing where it points.
        tiptap
          .chain()
          .focus()
          .insertContent({
            type: "text",
            text: label,
            marks: [{ type: "link", attrs: { href: url } }],
          })
          .run();
        return;
      }

      sourceHandle.current?.insertAtCursor(`[${label}](${url})`);
    },
    [isRich, tiptap, armUndoNote],
  );

  // ── The surface the toolbar drives ──────────────────────────────────────

  const surface = useMemo<ToolbarSurface | undefined>(() => {
    if (isRich) {
      if (!tiptap) return undefined;
      return richSurface(tiptap);
    }
    // Reading the handle needs a re-render trigger, which the cursor provides.
    return sourceSurface(sourceHandle, sourceCursor);
    // `richTick` is the re-render trigger for rich text: a new tick means the
    // TipTap selection moved, so the surface has to be rebuilt to read it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRich, tiptap, sourceCursor, richTick]);

  // Rich text and raw Markdown can hold different things, so the toolbar shows
  // only what the surface underneath it can actually apply.
  /**
   * The surface's own actions, plus any the app supplies.
   *
   * Some things worth reaching from the "/" menu and the toolbar need more
   * than the editor has: linking a repository file has to list the
   * repository, and capturing a page has to fetch it. Those live in the app,
   * so it hands them over here and gets told by id when one is chosen.
   */
  const actions = useMemo(
    () => [...insertActionsFor(isRich ? "rich" : "source"), ...(extraActions ?? [])],
    [isRich, extraActions],
  );

  const resolveImageSrc = images?.resolve;

  return (
    <div className={`flex min-h-0 flex-col ${className ?? ""}`}>
      {!hideModeSwitcher && onModeChange && (
        <div className="mb-3 flex justify-end">
          <div
            role="tablist"
            aria-label="Editor mode"
            className="flex shrink-0 rounded-lg border border-[var(--fl-border)] p-0.5"
          >
            {MODES.map((option) => (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={mode === option.value}
                title={option.hint}
                onClick={() => onModeChange(option.value)}
                className={`rounded-[6px] px-3 py-1 text-[13px] font-medium transition-colors ${
                  mode === option.value
                    ? "bg-[var(--fl-accent)] text-[var(--fl-accent-contrast)]"
                    : "text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* The whole bar goes, rather than being disabled in place: a row of
          twenty greyed-out buttons above a note you are reading is noise, and
          the lock button in the header already says why it is not there. */}
      {!hideToolbar && !readOnly && (
        <EditorToolbar
          actions={actions}
          onRun={runAction}
          disabled={isRich && !tiptap}
          status={imageStatus}
          onDismissStatus={() => setImageStatus(null)}
          end={toolbarEnd}
          {...(surface ? { surface } : {})}
        />
      )}

      {!hideToolbar && readOnly && toolbarEnd && (
        <div className="flex shrink-0 justify-center px-2 pb-2 pt-2">
          <div className={FLOATING}>{toolbarEnd}</div>
        </div>
      )}

      {/* "Just added X — Undo". Sits under the toolbar rather than floating
          over a corner of the window: it is about the thing that just
          appeared in the document, so it belongs next to it. */}
      {undoNote && surface?.canUndo && (
        <div
          role="status"
          className="flex shrink-0 items-center gap-2 border-b border-[var(--fl-border)] bg-[var(--fl-elevated)] px-3 py-1.5 text-[12.5px] text-[var(--fl-text)]"
        >
          <span className="flex-1 truncate">{undoNote} added</span>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              surface.undo();
              setUndoNote(null);
            }}
            className="rounded-md px-2 py-0.5 font-medium text-[var(--fl-accent)] transition-colors hover:bg-[var(--fl-surface)]"
          >
            Undo
          </button>
          <button
            type="button"
            aria-label="Dismiss"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => setUndoNote(null)}
            className="rounded-md px-1.5 text-[var(--fl-muted)] transition-colors hover:text-[var(--fl-text)]"
          >
            ✕
          </button>
        </div>
      )}

      {mode === "wysiwyg" && (
        <div className="relative min-h-0 flex-1 overflow-y-auto">
          <WysiwygEditor
            value={value}
            onChange={onChange}
            {...(onProperties ? { onProperties } : {})}
            editable={!readOnly}
            onReady={handleTiptapReady}
            onImageStatus={setImageStatus}
            slashActions={actionContext}
            {...(images ? { images } : {})}
            {...(links ? { links } : {})}
            {...(flashcards ? { flashcards } : {})}
            {...(canvas ? { canvas } : {})}
            {...(reading ? { reading } : {})}
            {...(course ? { course } : {})}
            {...(deck ? { deck } : {})}
            {...(claims ? { claims } : {})}
            {...(spelling ? { spelling } : {})}
            {...(glossary ? { glossary } : {})}
            {...(liveCode ? { liveCode } : {})}
            {...(runner ? { runner } : {})}
            {...(query ? { query } : {})}
            {...(savePicture ? { savePicture } : {})}
            {...(placeholder ? { placeholder } : {})}
            // A wide bottom pad so the last paragraph can be scrolled to the
            // middle of the screen instead of being pinned to the bottom edge.
            className="relative mx-auto w-full max-w-[46rem] px-6 pb-[40vh] pt-7"
          />
        </div>
      )}

      {mode === "source" && (
        <div className="mx-auto min-h-0 w-full max-w-[46rem] flex-1 overflow-hidden px-2">
          <SourceEditor
            value={value}
            onChange={onChange}
            {...(onProperties ? { onProperties } : {})}
            readOnly={readOnly}
            handleRef={sourceHandle}
            onCursorChange={handleCursor}
            revealLine={revealLine}
            slashActions={actionContext}
            {...(links ? { links } : {})}
            {...(canUpload && !readOnly ? { onImageFiles: handleSourceImages } : {})}
            {...(placeholder ? { placeholder } : {})}
            {...(spelling ? { spelling } : {})}
            showLineNumbers
          />
        </div>
      )}

      {mode === "split" && (
        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <div
            className="flex min-w-0 flex-col overflow-hidden"
            style={{ width: `${splitRatio}%` }}
          >
            <PaneLabel>Source</PaneLabel>
            <SourceEditor
              value={value}
              onChange={onChange}
              {...(onProperties ? { onProperties } : {})}
              readOnly={readOnly}
              handleRef={sourceHandle}
              onCursorChange={handleCursor}
              revealLine={revealLine}
              slashActions={actionContext}
              {...(links ? { links } : {})}
              {...(canUpload && !readOnly ? { onImageFiles: handleSourceImages } : {})}
              {...(placeholder ? { placeholder } : {})}
              {...(spelling ? { spelling } : {})}
              showLineNumbers
              className="min-h-0 w-full flex-1 overflow-hidden"
            />
          </div>

          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize panes"
            tabIndex={0}
            onPointerDown={handleDrag}
            onKeyDown={(event) => {
              // Keyboard resizing, so the divider is not mouse-only.
              if (event.key === "ArrowLeft") setSplitRatio((r) => Math.max(20, r - 5));
              if (event.key === "ArrowRight") setSplitRatio((r) => Math.min(80, r + 5));
            }}
            // A 1px line is a dexterity test, so the hit area is 9px wide with
            // the visible rule drawn inside it.
            className={`group relative w-[9px] shrink-0 cursor-col-resize focus:outline-none`}
          >
            <span
              aria-hidden="true"
              className={`absolute inset-y-0 left-1/2 w-px -translate-x-1/2 transition-colors ${
                dragging
                  ? "bg-[var(--fl-accent)]"
                  : "bg-[var(--fl-border)] group-hover:bg-[var(--fl-accent)] group-focus:bg-[var(--fl-accent)]"
              }`}
            />
          </div>

          <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--fl-surface)]">
            <PaneLabel>Preview</PaneLabel>
            <div className="min-h-0 flex-1 overflow-y-auto px-8 pb-16">
              <Preview
                markdown={value}
                {...(theme ? { theme } : {})}
                {...(resolveImageSrc ? { resolveImageSrc } : {})}
                {...(links ? { links } : {})}
                className="mx-auto max-w-2xl"
              />
            </div>
          </div>
        </div>
      )}

      {imageOpen && (
        <ImageDialog
          canUpload={canUpload}
          embedsInNote={images?.storesLocally === true}
          onUpload={uploadAndInsert}
          onUrl={insertImageSrc}
          onClose={() => setImageOpen(false)}
          {...(imageDestination ? { destination: imageDestination } : {})}
        />
      )}

      {linkRequest && (
        <LinkDialog
          initialText={linkRequest.text}
          initialUrl={linkRequest.url}
          onSubmit={applyLink}
          {...(isRich && tiptap?.isActive("link")
            ? { onRemove: () => tiptap.chain().focus().unsetLink().run() }
            : {})}
          onClose={() => setLinkRequest(null)}
        />
      )}
    </div>
  );
}

// ─── Surfaces ───────────────────────────────────────────────────────────────

/** The toolbar's view of the rich-text editor. */
function richSurface(editor: Editor): ToolbarSurface {
  const table: TableCommands | null = editor.isActive("table")
    ? {
        addRowBefore: () => editor.chain().focus().addRowBefore().run(),
        addRowAfter: () => editor.chain().focus().addRowAfter().run(),
        deleteRow: () => editor.chain().focus().deleteRow().run(),
        addColumnBefore: () => editor.chain().focus().addColumnBefore().run(),
        addColumnAfter: () => editor.chain().focus().addColumnAfter().run(),
        deleteColumn: () => editor.chain().focus().deleteColumn().run(),
        toggleHeaderRow: () => editor.chain().focus().toggleHeaderRow().run(),
        mergeOrSplit: () => editor.chain().focus().mergeOrSplit().run(),
        deleteTable: () => editor.chain().focus().deleteTable().run(),
      }
    : null;

  return {
    kind: "rich",
    isMarkActive: (mark) => editor.isActive(mark),
    toggleMark: (mark) => {
      const chain = editor.chain().focus();
      switch (mark) {
        case "bold":
          chain.toggleBold().run();
          break;
        case "italic":
          chain.toggleItalic().run();
          break;
        case "strike":
          chain.toggleStrike().run();
          break;
        case "underline":
          chain.toggleUnderline().run();
          break;
        case "code":
          chain.toggleCode().run();
          break;
        case "highlight":
          chain.toggleHighlight().run();
          break;
      }
    },
    blockStyle: richBlockStyle(editor),
    setBlockStyle: (style) => {
      // The line, or the lines highlighted — not the whole paragraph they
      // happen to share. Without this, choosing Heading 3 with one line
      // selected made a heading of every line in the paragraph, the link
      // above it included.
      isolateCurrentLine(editor);

      const chain = editor.chain().focus();
      if (style === "paragraph") {
        // Blockquote and code block are wrappers rather than node types, so
        // "Normal text" has to lift out of them as well.
        if (editor.isActive("blockquote")) chain.lift("blockquote");
        if (editor.isActive("codeBlock")) chain.setParagraph().run();
        else chain.setParagraph().run();
        return;
      }
      if (style === "quote") return chain.toggleBlockquote().run();
      if (style === "code") return chain.toggleCodeBlock().run();

      const level = Number(style.slice(1)) as 1 | 2 | 3 | 4 | 5 | 6;
      chain.setHeading({ level }).run();
    },
    isListActive: (kind) =>
      editor.isActive(
        kind === "bullet" ? "bulletList" : kind === "ordered" ? "orderedList" : "taskList",
      ),
    isLinkActive: () => editor.isActive("link"),
    undo: () => editor.chain().focus().undo().run(),
    redo: () => editor.chain().focus().redo().run(),
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
    // In a list this nests; elsewhere ProseMirror has nothing to indent, which
    // is also true of markdown outside a list.
    indent: () => {
      if (!editor.chain().focus().sinkListItem("taskItem").run()) {
        editor.chain().focus().sinkListItem("listItem").run();
      }
    },
    outdent: () => {
      if (!editor.chain().focus().liftListItem("taskItem").run()) {
        editor.chain().focus().liftListItem("listItem").run();
      }
    },
    clearFormatting: () => editor.chain().focus().unsetAllMarks().clearNodes().run(),
    table,
  };
}

function richBlockStyle(editor: Editor): BlockStyle {
  for (const level of [1, 2, 3, 4, 5, 6] as const) {
    if (editor.isActive("heading", { level })) return `h${level}` as BlockStyle;
  }
  if (editor.isActive("codeBlock")) return "code";
  if (editor.isActive("blockquote")) return "quote";
  return "paragraph";
}

/**
 * The toolbar's view of the raw-markdown editor.
 *
 * Everything here works on text, because that is all raw markdown is. The
 * important part is that the *same* buttons do the *same* thing: selecting a
 * word and pressing Bold wraps it in `**`, and the paragraph dropdown reads
 * the line the caret is on rather than being permanently blank.
 */
function sourceSurface(
  handleRef: React.RefObject<SourceEditorHandle | null>,
  _cursor: CursorPosition | null,
): ToolbarSurface {
  const handle = () => handleRef.current;
  const line = handle()?.currentLine() ?? "";
  const selection = handle()?.selection() ?? "";

  const wrappedIn = (open: string, close = open) =>
    selection.length > open.length + close.length &&
    selection.startsWith(open) &&
    selection.endsWith(close);

  return {
    kind: "source",
    isMarkActive: (mark) => {
      switch (mark) {
        case "bold":
          return wrappedIn("**");
        case "italic":
          return wrappedIn("_");
        case "underline":
          return wrappedIn("<u>", "</u>");
        case "strike":
          return wrappedIn("~~");
        case "code":
          return wrappedIn("`");
        case "highlight":
          return wrappedIn("==");
      }
    },
    toggleMark: (mark: FormatMark) => {
      // The one mark whose two ends differ.
      if (mark === "underline") return handle()?.wrapSelection("<u>", "</u>");

      const markers: Record<Exclude<FormatMark, "underline">, string> = {
        bold: "**",
        italic: "_",
        strike: "~~",
        code: "`",
        highlight: "==",
      };
      handle()?.wrapSelection(markers[mark]);
    },
    blockStyle: sourceBlockStyle(line),
    setBlockStyle: (style) => {
      const target = handle();
      if (!target) return;

      const HEADING = /^#{1,6} /;
      const ANY_BLOCK = /^(#{1,6} |> )/;

      if (style === "paragraph") return target.toggleLinePrefix("", ANY_BLOCK);
      if (style === "quote") return target.toggleLinePrefix("> ");
      if (style === "code") return runSourceAction(target, "code");

      const level = Number(style.slice(1));
      target.toggleLinePrefix(`${"#".repeat(level)} `, HEADING);
    },
    isListActive: (kind) => {
      if (kind === "task") return /^\s*- \[[ xX]\] /.test(line);
      if (kind === "ordered") return /^\s*\d+\. /.test(line);
      return /^\s*[-*+] (?!\[[ xX]\])/.test(line);
    },
    undo: () => handle()?.undo(),
    redo: () => handle()?.redo(),
    canUndo: handle()?.canUndo() ?? false,
    canRedo: handle()?.canRedo() ?? false,
    indent: () => handle()?.indent(1),
    outdent: () => handle()?.indent(-1),
    clearFormatting: () => {
      const target = handle();
      if (!target) return;
      // Take the block marker off and unwrap the common inline markers around
      // the selection — the markdown equivalent of "back to plain text".
      target.toggleLinePrefix("", /^(#{1,6} |> |- \[[ xX]\] |[-*+] |\d+\. )/);
    },
    // Markdown tables are text, so there is no cell to stand in and no
    // structure to act on. The dedicated row-and-column controls stay in rich
    // text rather than appearing here and doing nothing.
    table: null,
  };
}

function sourceBlockStyle(line: string): BlockStyle {
  const heading = /^(#{1,6}) /.exec(line);
  if (heading) return `h${heading[1]!.length}` as BlockStyle;
  if (/^> /.test(line)) return "quote";
  if (/^```/.test(line)) return "code";
  return "paragraph";
}

/**
 * The toolbar state, in a form cheap to compare.
 *
 * Every value the bar renders has to be in here, or the button will keep
 * showing the state of wherever the caret used to be.
 */
function signatureOf(editor: Editor): string {
  // `link` is in here for the same reason as the rest: the toolbar reports
  // what is applied to the text under the caret, and a link is applied to text
  // as much as bold is.
  const marks = ["bold", "italic", "underline", "strike", "code", "highlight", "link"]
    .map((mark) => (editor.isActive(mark) ? "1" : "0"))
    .join("");
  const lists = ["bulletList", "orderedList", "taskList"]
    .map((list) => (editor.isActive(list) ? "1" : "0"))
    .join("");

  return [
    marks,
    lists,
    richBlockStyle(editor),
    editor.isActive("table") ? "t" : "-",
    editor.can().undo() ? "u" : "-",
    editor.can().redo() ? "r" : "-",
  ].join("|");
}

/**
 * The small caption above each split pane.
 *
 * Two undifferentiated columns of text is a puzzle for anyone who has not used
 * a split editor before; naming them costs one line each.
 */
function PaneLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="shrink-0 px-4 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fl-muted)]">
      {children}
    </p>
  );
}
