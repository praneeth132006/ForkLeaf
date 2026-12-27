"use client";

import type { QueryBridge } from "./extensions/QueryResult";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { useEditor, useEditorState, EditorContent } from "@tiptap/react";
import type { EditorView } from "@tiptap/pm/view";
import { BubbleMenu } from "@tiptap/react/menus";
import { Formatting } from "./extensions/Formatting";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Link from "@tiptap/extension-link";
import { TableRow, TableHeader, TableCell } from "@tiptap/extension-table";
import { Markdown, type MarkdownStorage } from "tiptap-markdown";
import { DOMParser as ProseDOMParser } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/core";
import { SourceKeeper, type BlockToken } from "./keep-source";
import { HardBreak, MixedTaskList, Table, Text } from "./extensions/PlainMarkdown";
import { MathsBlock, MathsInline } from "./extensions/Maths";

import { CodeBlock, type RunBridge } from "./extensions/CodeBlock";
import { ResolvedImage } from "./extensions/ResolvedImage";
import { YoutubeEmbed } from "./extensions/YoutubeEmbed";
import {
  ColouredHighlight,
  HIGHLIGHT_COLOURS,
  DEFAULT_HIGHLIGHT,
} from "./extensions/ColouredHighlight";
import { Underline } from "./extensions/Underline";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import { imagesFrom, type ImageBridge } from "./images";
import { MermaidBlock, type SavePicture } from "./extensions/MermaidBlock";
import { FlashcardBlock, type FlashcardBridge } from "./extensions/FlashcardBlock";
import { CanvasBlock, type CanvasBridge } from "./extensions/CanvasBlock";
import { ReadingBlock, type ReadingBridge } from "./extensions/ReadingBlock";
import { CourseBlock, type CourseBridge } from "./extensions/CourseBlock";
import { DeckBlock, type DeckBridge } from "./extensions/DeckBlock";
import { HandsFreeBlock, browserSpeech, type SpeechKit } from "./extensions/HandsFreeBlock";
import { ClaimChecker, claimCheckerKey, type ClaimBridge } from "./extensions/ClaimChecker";
import { DecisionBlock } from "./extensions/DecisionBlock";
import { Spelling, spellingKey } from "./extensions/Spelling";
import { Callouts } from "./extensions/Callouts";
import { LongTables } from "./extensions/LongTables";
import { TextDirection } from "./extensions/TextDirection";
import { TextCaret } from "./extensions/TextCaret";
import { Glossary, glossaryKey, type GlossaryBridge } from "./extensions/Glossary";
import { LiveCodeBlock, type LiveCodeBridge } from "./extensions/LiveCodeBlock";
import type { SpellBridge } from "./spelling";
import { Wikilink } from "./extensions/Wikilink";
import { EnterIsALineBreak } from "./extensions/EnterIsALineBreak";
import { ShortcutsAfterLineBreak } from "./extensions/ShortcutsAfterLineBreak";
import { MarksAfterLineBreak } from "./extensions/MarksAfterLineBreak";
import { SmartPaste } from "./extensions/SmartPaste";
import { LeaveInlineMark } from "./extensions/LeaveInlineMark";
import { RoomToWrite, roomBelow } from "./extensions/RoomToWrite";
import { LinkMenu, type MenuPlace } from "./LinkMenu";
import type { NoteFrontmatter } from "@forkleaf/types";
import type { LinkBridge } from "./links";
import { readSlashState } from "./extensions/SlashCommands";
import { isolateCurrentLine } from "./isolate-line";
import { caretBelow, CARET_ROOM, keepCaretInView } from "./caret";
import { type ActionContext } from "./insert-actions";
import { rememberBlock } from "./block-recents";
import { useMenuAria } from "./menu-aria";
import { listMarkerFor } from "./list-marker";
import { filterSlashItems, groupSlashItems, insertTextOf, type SlashItem } from "./slash-items";

/**
 * tiptap-markdown targets Tiptap 2 and does not augment Tiptap 3's `Storage`,
 * so this reads it through the package's own shape. The serialiser and the
 * parser's `md` are not in its published types.
 */
function markdownStorage(editor: Editor) {
  return (
    editor.storage as unknown as {
      markdown: MarkdownStorage & {
        serializer: { serialize: (content: unknown) => string };
        options: { bulletListMarker: string };
        parser: {
          parse: (markdown: string) => string;
          md: { parse: (markdown: string, env: object) => BlockToken[] };
        };
      };
    }
  ).markdown;
}

/**
 * The whole document as markdown, every block freshly written.
 *
 * What the file gets is `SourceKeeper.write`, which uses this only for blocks
 * that changed. Exported for the tests that pin down how each kind of block is
 * written.
 */
export function markdownOf(editor: Editor): string {
  return markdownStorage(editor).getMarkdown();
}

function sourceKeeperFor(editor: Editor): SourceKeeper {
  const { serializer, parser, options } = markdownStorage(editor);
  const reader = ProseDOMParser.fromSchema(editor.schema);
  return new SourceKeeper({
    tokens: (markdown) => parser.md.parse(markdown, {}),
    nodes: (markdown) => {
      const html = new DOMParser().parseFromString(
        `<body>${parser.parse(markdown)}</body>`,
        "text/html",
      );
      return [...reader.parse(html.body).children];
    },
    write: (nodes, source) => {
      options.bulletListMarker = listMarkerFor(source);
      return serializer.serialize(editor.schema.topNodeType.create(null, nodes));
    },
  });
}

export interface WysiwygEditorProps {
  /** Markdown body, excluding frontmatter. */
  value: string;
  onChange: (markdown: string) => void;
  /** Given the properties of a whole note pasted at the top of this one. */
  onProperties?: (found: NoteFrontmatter) => void;
  placeholder?: string;
  autoFocus?: boolean;
  className?: string;
  /** Hands the Tiptap instance up so a shared toolbar can drive it. */
  onReady?: (editor: Editor | null) => void;
  /** Where pasted and dropped images go, and how stored ones are displayed. */
  images?: ImageBridge;
  /** Called while an image is being stored, so the app can say something. */
  onImageStatus?: (status: { busy: boolean; error: string | null }) => void;
  /**
   * What the app can do for the `/` menu that a markdown command cannot.
   *
   * `/image` has to open the same picker the toolbar's Image button does, or
   * the two routes to the same feature behave differently.
   */
  slashActions?: ActionContext;
  /** How `[[wikilinks]]` resolve, and what ⌘-clicking one does. */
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
  /** Speaking and listening for hands-free review; the browser's own by default. */
  speech?: () => SpeechKit | null;
  /** Underlines claims nothing in the notebook backs, while it is on for the note. */
  claims?: ClaimBridge;
  /** Underlines misspelt words and offers corrections, while it is switched on. */
  spelling?: SpellBridge;
  /** Terms the notebook defines, underlined with their definition on hover. */
  glossary?: GlossaryBridge;
  /** Reads repositories for live code blocks. */
  liveCode?: LiveCodeBridge;
  /** Whether code blocks can run here, and how to sign in when they cannot. */
  runner?: RunBridge;
  query?: QueryBridge;
  /** Saves a diagram as a picture. */
  savePicture?: SavePicture;
  /** Today, as `YYYY-MM-DD`, for dating decisions. The device's own by default. */
  today?: () => string;
  /**
   * Makes the note readable but not writable.
   *
   * Tiptap's own `editable` flag, which takes `contenteditable` off the
   * surface: no caret, no input, no drag-and-drop into it, and the browser
   * itself stops treating it as somewhere text can go. Clicking still selects
   * text and still follows links, because reading a locked note is the entire
   * point of locking one.
   */
  editable?: boolean;
}

/**
 * Notion-style editing surface.
 *
 * Markdown is the source of truth in both directions: Tiptap parses it on load
 * and serialises back on every change, so the file on GitHub stays plain
 * markdown that renders anywhere. Nothing is stored in a proprietary shape.
 */
export function WysiwygEditor({
  value,
  onChange,
  onProperties,
  placeholder = "Type / for commands…",
  autoFocus = false,
  className,
  onReady,
  images,
  onImageStatus,
  slashActions,
  editable = true,
  links,
  flashcards,
  canvas,
  reading,
  course,
  deck,
  speech,
  claims,
  spelling,
  glossary,
  liveCode,
  runner,
  query,
  savePicture,
  today,
}: WysiwygEditorProps) {
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Read through refs rather than captured in the extension list: the editor
  // is built once, and an image bridge that arrives a render later (the
  // workspace resolves asynchronously) has to reach the already-built editor.
  const imagesRef = useRef<ImageBridge | undefined>(images);
  imagesRef.current = images;
  const onImageStatusRef = useRef(onImageStatus);
  onImageStatusRef.current = onImageStatus;
  const linksRef = useRef<LinkBridge | undefined>(links);
  linksRef.current = links;
  const flashcardsRef = useRef<FlashcardBridge | undefined>(flashcards);
  flashcardsRef.current = flashcards;
  const canvasRef = useRef<CanvasBridge | undefined>(canvas);
  canvasRef.current = canvas;
  const readingRef = useRef<ReadingBridge | undefined>(reading);
  readingRef.current = reading;
  const courseRef = useRef<CourseBridge | undefined>(course);
  courseRef.current = course;
  const deckRef = useRef<DeckBridge | undefined>(deck);
  deckRef.current = deck;
  const speechRef = useRef(speech);
  speechRef.current = speech;
  const claimsRef = useRef<ClaimBridge | undefined>(claims);
  claimsRef.current = claims;
  const onPropertiesRef = useRef(onProperties);
  onPropertiesRef.current = onProperties;
  const spellingRef = useRef<SpellBridge | undefined>(spelling);
  spellingRef.current = spelling;
  const glossaryRef = useRef<GlossaryBridge | undefined>(glossary);
  glossaryRef.current = glossary;
  const liveCodeRef = useRef<LiveCodeBridge | undefined>(liveCode);
  liveCodeRef.current = liveCode;
  const runnerRef = useRef(runner);
  runnerRef.current = runner;
  const queryRef = useRef(query);
  queryRef.current = query;
  const savePictureRef = useRef(savePicture);
  savePictureRef.current = savePicture;
  const todayRef = useRef(today);
  todayRef.current = today;

  /**
   * Images waiting to hear that the resolver knows something new.
   *
   * The bridge resolves a note-relative path against a store that fills up
   * while the note is open, so an image inserted before its bytes are
   * published there resolves to a placeholder. Each rendered image subscribes
   * and re-asks whenever a new bridge arrives, which is what a new entry in
   * that store looks like from in here.
   */
  const resolveListeners = useRef<Set<() => void>>(new Set());
  const subscribeToResolver = useCallback((listener: () => void) => {
    resolveListeners.current.add(listener);
    return () => {
      resolveListeners.current.delete(listener);
    };
  }, []);

  // Deliberately without a dependency list. What images need to hear about is
  // a change in what the resolver *answers*, and the bridge is a closure over
  // state held by the app — its identity says nothing reliable about that.
  // Re-asking is a lookup per image, and only touches the DOM when the answer
  // has actually changed.
  useEffect(() => {
    for (const listener of resolveListeners.current) listener();
  });

  // Guards the value-sync effect: without it, our own serialised output feeds
  // straight back in and resets the cursor to the top on every keystroke.
  const applyingExternal = useRef(false);

  /**
   * Every markdown string this editor has handed upwards.
   *
   * The parent stores the value and passes it back, so a render or two later
   * our own edit arrives as a `value` prop. If more was typed in the meantime
   * that prop is already stale, and applying it silently threw the newer
   * keystrokes away — which is what made blocks disappear and characters land
   * in the paragraph above the one being typed in.
   *
   * Recognising the echo is the whole fix: anything in here came from us and
   * must never be written back over a document that has since moved on.
   */
  const emitted = useRef<string[]>([]);

  const remember = useCallback((markdown: string) => {
    emitted.current.push(markdown);
    // Only the recent past matters; an unbounded list would grow for as long
    // as the note stays open.
    if (emitted.current.length > 60) emitted.current.shift();
  }, []);

  const extensions = useMemo(
    () => [
      Formatting.configure({
        heading: { levels: [1, 2, 3, 4, 5, 6] },
        // Replaced below by the highlighting one, which also carries the
        // language picker. Two extensions cannot both own the `codeBlock` node.
        codeBlock: false,
        link: false,
        // Replaced by the one that knows how to write itself to the file.
        underline: false,
        // These three write themselves the way people do. See PlainMarkdown.
        text: false,
        hardBreak: false,
      }),
      Text,
      HardBreak,
      MathsInline,
      MathsBlock,
      Placeholder.configure({ placeholder }),
      Underline,
      ColouredHighlight.configure({ multicolor: true }),
      Typography,
      // Written without a blank line between the tasks, like other lists.
      TaskList.extend({
        addAttributes: () => ({
          tight: {
            default: true,
            parseHTML: (element) => !element.querySelector("p"),
            renderHTML: () => ({}),
          },
        }),
      }),
      TaskItem.configure({ nested: true }),
      MixedTaskList,
      // `allowBase64` is on because a workspace with no repository behind it
      // has nowhere to commit a file to, and inlining the image is the only
      // way "paste a screenshot" can work there at all.
      ResolvedImage.configure({
        inline: false,
        allowBase64: true,
        resolveSrc: (src: string) => imagesRef.current?.resolve?.(src) ?? src,
        subscribe: subscribeToResolver,
        portableSrc: (src: string) => imagesRef.current?.portable?.(src) ?? null,
        localSrc: (portable: string) => imagesRef.current?.localize?.(portable) ?? null,
        HTMLAttributes: { loading: "lazy" },
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        // Carried on the mark so a link survives into exported HTML pointing
        // outward rather than replacing the page it was exported from. In the
        // editor itself the click is handled below, since an editable document
        // does not follow hrefs.
        HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" },
        // Anything outside this list is dropped, which closes the
        // javascript:-URL XSS vector on pasted links.
        protocols: ["http", "https", "mailto"],
      }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
      LongTables,
      CodeBlock.configure({ runner: () => runnerRef.current, query: () => queryRef.current }),
      MermaidBlock.configure({ savePicture: () => savePictureRef.current }),
      YoutubeEmbed,
      // Cards and boards drawn where they were written, rather than left as the
      // text they are stored as or opened in a window of their own.
      FlashcardBlock.configure({ bridge: () => flashcardsRef.current }),
      CanvasBlock.configure({ bridge: () => canvasRef.current }),
      ReadingBlock.configure({ bridge: () => readingRef.current }),
      CourseBlock.configure({ bridge: () => courseRef.current }),
      DeckBlock.configure({ bridge: () => deckRef.current }),
      ClaimChecker.configure({ bridge: () => claimsRef.current }),
      TextDirection,
      Callouts,
      Spelling.configure({ bridge: () => spellingRef.current }),
      TextCaret,
      Glossary.configure({ bridge: () => glossaryRef.current }),
      LiveCodeBlock.configure({ bridge: () => liveCodeRef.current }),
      DecisionBlock.configure({
        today: () => {
          if (todayRef.current) return todayRef.current();
          const now = new Date();
          const pad = (n: number) => String(n).padStart(2, "0");
          return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
        },
      }),
      HandsFreeBlock.configure({
        speech: () => (speechRef.current ? speechRef.current() : browserSpeech()),
      }),
      // Read through the ref, not captured: the extension list is built once,
      // and the bridge arrives a render later once the workspace resolves.
      Wikilink.configure({ bridge: () => linksRef.current }),
      // After the nodes it defers to, so their own Enter handling is already
      // registered when this decides whether to step aside.
      EnterIsALineBreak,
      // After it, because it exists to repair what that one changes: a line
      // that begins after a hard break rather than at the start of a block.
      ShortcutsAfterLineBreak,
      MarksAfterLineBreak,
      // Reshapes what the clipboard hands over — code into a code block, lines
      // into lines. Registered before the markdown extension because it
      // borrows that one's text parser and has to be able to stand aside for
      // it, not the other way round.
      SmartPaste.configure({ onProperties: () => onPropertiesRef.current }),
      // Before the marks' own `exitable` handling, which only fires at the end
      // of a whole paragraph — which, with Enter making lines, is rarely where
      // anybody is standing.
      LeaveInlineMark,
      // Last of the keyboard extensions: its Enter and ↓ only do anything in
      // the places every other handler has already declined.
      RoomToWrite,
      Markdown.configure({
        html: false,
        transformPastedText: true,
        transformCopiedText: true,
        /**
         * A newline is a line break.
         *
         * CommonMark says a single newline inside a paragraph is a space,
         * which is right for prose meant to be typeset and wrong for a
         * notebook — and it made the two editing surfaces disagree about the
         * same file: four lines in the source view, one run-on paragraph in
         * rich text, with nothing to say which one the file really was.
         *
         * Matched by `remark-breaks` in the preview and the export, and by the
         * escape repair above on the way back out, so the round trip is exact
         * in both directions.
         */
        breaks: true,
        linkify: true,
      }),
    ],
    [placeholder, subscribeToResolver],
  );

  /**
   * Stores dropped or pasted images and puts them in the document.
   *
   * Uploading takes a round trip to GitHub, so the images are inserted when
   * they land rather than optimistically: a placeholder that later fails would
   * leave a broken node in a file that autosaves. The status callback is what
   * tells the reader something is happening in the meantime.
   */
  const insertImages = useCallback(async (view: EditorView, files: File[], at?: number) => {
    const bridge = imagesRef.current;
    if (!bridge?.upload || files.length === 0) return;

    onImageStatusRef.current?.({ busy: true, error: null });

    let position = at;
    try {
      for (const file of files) {
        const src = await bridge.upload(file);
        if (!src) continue;

        const node = view.state.schema.nodes.image?.create({ src, alt: file.name });
        if (!node) continue;

        const tr = view.state.tr;

        /**
         * A paste replaces the selection, which is what puts the picture *in*
         * an empty paragraph rather than leaving a blank line above it. A drop
         * knows the position it landed on and inserts there.
         */
        if (position === undefined) tr.replaceSelectionWith(node, false);
        else tr.insert(position, node);
        view.dispatch(tr);

        /**
         * Where the image actually ended up, read off the document.
         *
         * Two more obvious answers are both wrong, and both were tried. Adding
         * the node's size to the insertion point assumes a plain insertion,
         * and inserting a block where the caret is inside a paragraph splits
         * that paragraph — so the sum came out two tokens short. Mapping the
         * caret position through the transaction is worse: when the caret is
         * at the *end* of a paragraph the image goes in after that block
         * entirely, the insertion is past the position being mapped, and the
         * mapping quite correctly returns the caret exactly where it was —
         * above the picture, which is where people found it.
         *
         * The src carries a random tail precisely so no two uploads collide,
         * which makes this lookup unambiguous.
         */
        let end: number | null = null;
        view.state.doc.descendants((child, pos) => {
          if (child.type.name === "image" && child.attrs.src === src) end = pos + child.nodeSize;
        });

        // Anything after the first lands below the one before it.
        position = end ?? position;
      }
      /**
       * The caret goes below the picture, on a line of its own.
       *
       * An image is a block, so after inserting one the selection sat on the
       * node itself: the next thing typed replaced the image that had just
       * been uploaded, and the way to avoid that was to know to click below it
       * first. Pasting a screenshot into a note is nearly always followed by
       * writing about the screenshot.
       */
      if (position !== undefined) caretBelow(view, position);

      // The upload stored the image locally and called setAssetUrls(), which
      // is a React state update. That update was processed while `await`
      // yielded — *before* the node was created and its view registered a
      // resolve listener. So the useEffect that normally notifies listeners
      // already ran against an empty set. Fire every listener now so the
      // freshly-registered paint() callbacks re-ask the resolver, which
      // already has the correct blob URL.
      for (const listener of resolveListeners.current) listener();
      onImageStatusRef.current?.({ busy: false, error: null });
    } catch (error) {
      onImageStatusRef.current?.({
        busy: false,
        error: error instanceof Error ? error.message : "That image could not be added.",
      });
    }
  }, []);

  /** What the note said in every block that has not been changed since. */
  const keeper = useRef<{ editor: Editor; source: SourceKeeper } | null>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  /** The text the editor was built from, which `value` may have moved on from. */
  const builtFrom = useRef(value);

  const editor = useEditor({
    extensions,
    onBeforeCreate: () => {
      keeper.current = null;
      builtFrom.current = valueRef.current;
    },
    content: value,
    editable,
    autofocus: autoFocus,
    // Required in Next.js: rendering the editor during SSR causes a hydration
    // mismatch because ProseMirror generates DOM the server cannot produce.
    immediatelyRender: false,
    editorProps: {
      // Room above and below the caret, so the line being written never sits
      // on (or under) the edge of the window. See CARET_ROOM.
      scrollMargin: CARET_ROOM,
      scrollThreshold: CARET_ROOM,
      // The browser's own spell checker is turned off while ForkLeaf's is on,
      // so a misspelt word is not underlined twice in two different colours.
      attributes: () => ({
        class: "fl-prose focus:outline-none min-h-[50vh]",
        "aria-label": "Note content",
        spellcheck: spellingRef.current?.enabled ? "false" : "true",
      }),
      /**
       * Clicking a link follows it, in a tab of its own.
       *
       * `openOnClick` is off, which used to mean a link in rich text did
       * nothing at all: a captured web source rendered its address and its
       * archived copy and neither could be opened, in the one view most people
       * write in. A link you cannot follow is not a link.
       *
       * The usual objection is that a plain click has to place the caret,
       * since this is text being written — so Alt-click still does, and the
       * hover card says so. Alt is the escape hatch here rather than the other
       * way round because following a link is what people do to a link a
       * hundred times for every time they edit its text, and the rare case is
       * the one that should take the modifier.
       *
       * A new tab, always: the alternative navigates away from a note that may
       * hold unsaved writing.
       */
      handleClick: (_view, _pos, event) => {
        // Alt is "put the caret in here", and every other modifier is the
        // browser's own — ⇧ extends a selection, and ⌘/Ctrl already mean "open
        // in a new tab" everywhere else, which is what this does anyway.
        if (event.altKey || event.shiftKey) return false;

        const anchor = (event.target as HTMLElement | null)?.closest<HTMLAnchorElement>("a[href]");
        const href = anchor?.getAttribute("href") ?? "";
        if (!/^(https?:\/\/|mailto:)/i.test(href)) return false;

        event.preventDefault();
        window.open(href, "_blank", "noopener,noreferrer");
        return true;
      },
      handlePaste: (view, event) => {
        // ProseMirror will not apply a paste to a non-editable view, but this
        // handler does not paste — it uploads a file and inserts markdown of
        // its own, which would sail straight past that.
        if (!view.editable) return false;

        const files = imagesFrom(event.clipboardData);
        if (files.length === 0 || !imagesRef.current?.upload) return false;

        // Claim the event: letting ProseMirror also handle it pastes the
        // clipboard's HTML fallback, which for a screenshot is an <img> with a
        // blob: URL that stops working the moment the page reloads.
        event.preventDefault();
        void insertImages(view, files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        if (!view.editable) return false;
        // A node being dragged within the document is not an upload.
        if (moved) return false;

        const files = imagesFrom((event as DragEvent).dataTransfer);
        if (files.length === 0 || !imagesRef.current?.upload) return false;

        event.preventDefault();
        const at = view.posAtCoords({
          left: (event as DragEvent).clientX,
          top: (event as DragEvent).clientY,
        })?.pos;
        void insertImages(view, files, at);
        return true;
      },
    },
    onUpdate: ({ editor: instance }) => {
      if (applyingExternal.current) return;

      const markdown = keeper.current?.source.write(instance.state.doc) ?? markdownOf(instance);
      // Room made to write in, after a card, is not a change to the note: saying
      // so saved a note for being opened. Both have to agree, since the value
      // here can be a keystroke behind what was last reported.
      const reported = emitted.current.at(-1);
      if (markdown === valueRef.current && (reported ?? markdown) === markdown) return;
      remember(markdown);
      onChangeRef.current(markdown);
    },
  });

  // Before anything else touches the document it was just read into.
  useEffect(() => {
    if (!editor || keeper.current?.editor === editor) return;
    const source = sourceKeeperFor(editor);
    source.load(builtFrom.current, editor.state.doc);
    keeper.current = { editor, source };
  }, [editor]);

  /**
   * Puts the caret in the note's body rather than in its title.
   *
   * A note opens with the selection at position zero, which is inside the
   * leading `# Title` — so the formatting bar greeted every new note with
   * "Heading 1", and the first thing typed became part of the title. The body
   * is where writing actually starts, so that is where the caret goes.
   *
   * A brand-new note is *only* a title, with no body to put the caret in, so
   * one empty paragraph is added. It is added behind `applyingExternal`, which
   * is the same guard the external-value sync uses: an empty trailing
   * paragraph serialises back to no markdown at all, so reporting it as an
   * edit would mark a note dirty for a change that does not exist on disk.
   *
   * The selection is moved without taking focus. This runs on mount for every
   * note opened, and stealing focus from, say, the search box because a note
   * finished loading is its own kind of rude.
   */
  useEffect(() => {
    if (!editor) return;

    const first = editor.state.doc.firstChild;
    if (first?.type.name !== "heading") return;

    // Just past the title node. `+1` steps inside the block that follows it,
    // which is where its text begins.
    const body = first.nodeSize + 1;

    const paragraph = editor.state.schema.nodes.paragraph;
    const tr = editor.state.tr;

    if (body >= tr.doc.content.size) {
      if (!paragraph) return;
      tr.insert(tr.doc.content.size, paragraph.create());
    }

    // One transaction, so the caret is placed against the document that has
    // the paragraph in it. Moving it in a second dispatch put it at position
    // 16 of a fifteen-position document, which ProseMirror clamps back to the
    // end of the title — exactly the place this exists to avoid.
    tr.setSelection(TextSelection.near(tr.doc.resolve(body)));
    // Kept out of the undo stack: pressing undo on a note you have just opened
    // should do nothing, not delete a paragraph you never typed.
    tr.setMeta("addToHistory", false);

    applyingExternal.current = true;
    editor.view.dispatch(tr);
    applyingExternal.current = false;
    // Mount only. Re-running as the document changes would drag the caret back
    // to the top every time the note synced.
  }, [editor]);

  // The notebook has been read, or a note was made or renamed: a link that was
  // missing may work now. Repaints without a transaction, see `Wikilink`.
  const resolveLink = links?.resolve;
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.view.updateState(editor.state);
  }, [editor, resolveLink]);

  // The claim checker was switched, or has a newer notebook to check against:
  // repaint its marks. A meta-only transaction, so the note does not change.
  //
  // Only when it actually changes after the editor exists: the extension reads
  // the bridge as it is built, and a transaction on mount — even one that
  // changes nothing — let a note that ends in a card grow a paragraph and
  // report an edit just for being opened.
  const paintedClaims = useRef<{ editor: Editor | null; claims: ClaimBridge | undefined }>({
    editor: null,
    claims,
  });
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const painted = paintedClaims.current;
    paintedClaims.current = { editor, claims };
    if (painted.editor !== editor || painted.claims === claims) return;
    editor.view.dispatch(editor.state.tr.setMeta(claimCheckerKey, true));
  }, [editor, claims]);

  // The same for spelling: switched on or off, or answers back from the
  // dictionary for words it had not checked yet.
  const paintedSpelling = useRef<{ editor: Editor | null; spelling: SpellBridge | undefined }>({
    editor: null,
    spelling,
  });
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const painted = paintedSpelling.current;
    paintedSpelling.current = { editor, spelling };
    if (painted.editor !== editor || painted.spelling === spelling) return;
    editor.view.dispatch(editor.state.tr.setMeta(spellingKey, {}));
  }, [editor, spelling]);

  // And for the glossary: switched, or a term defined or removed somewhere.
  const paintedGlossary = useRef<{ editor: Editor | null; glossary: GlossaryBridge | undefined }>({
    editor: null,
    glossary,
  });
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    const painted = paintedGlossary.current;
    paintedGlossary.current = { editor, glossary };
    if (painted.editor !== editor || painted.glossary === glossary) return;
    editor.view.dispatch(editor.state.tr.setMeta(glossaryKey, true));
  }, [editor, glossary]);

  // Hand the instance to the parent once it exists, and take it back on
  // unmount so a toolbar never holds a destroyed editor.
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  // The line being written stays on screen while the note changes height.
  useEffect(() => {
    if (!editor) return;
    return keepCaretInView(editor.view);
  }, [editor]);

  useEffect(() => {
    onReadyRef.current?.(editor ?? null);
    return () => onReadyRef.current?.(null);
  }, [editor]);

  /**
   * Locking and unlocking an editor that already exists.
   *
   * `editable` is read when the editor is built, and the editor is built once
   * per note — so without this, locking a note you already had open changed
   * nothing until you closed and reopened it, which is the worst possible
   * behaviour for a switch whose whole job is to be trusted.
   */
  useEffect(() => {
    if (editor && editor.isEditable !== editable) editor.setEditable(editable);
  }, [editor, editable]);

  // Pull external changes in (switching notes, resolving a conflict) without
  // disturbing the caret during normal typing.
  useEffect(() => {
    if (!editor) return;

    const source = keeper.current?.source;
    const current = source?.write(editor.state.doc) ?? markdownOf(editor);
    if (sameMarkdown(current, value)) return;

    // A value we produced ourselves, arriving late. The document is already
    // at least as new as this, so rebuilding it from the prop would undo work.
    if (emitted.current.some((seen) => sameMarkdown(seen, value))) return;

    applyingExternal.current = true;
    editor.commands.setContent(value, { emitUpdate: false });
    source?.load(value, editor.state.doc);
    applyingExternal.current = false;
    // The history above describes a document that no longer exists.
    emitted.current = [];
  }, [value, editor]);

  if (!editor) {
    return <div className={className} aria-busy="true" />;
  }

  return (
    <div
      className={className}
      // The space under a long note belongs to this wrapper, not the editor.
      // A click there writes below the last block, or at the end of the text.
      onMouseDown={(event) => {
        if (!editor || !editor.isEditable || event.button !== 0) return;
        if (editor.view.dom.contains(event.target as globalThis.Node)) return;
        if (roomBelow(editor.view, event.clientY)) {
          event.preventDefault();
          editor.view.focus();
          return;
        }
        if (event.clientY > editor.view.dom.getBoundingClientRect().bottom) {
          event.preventDefault();
          editor.commands.focus("end");
        }
      }}
    >
      <SlashMenu editor={editor} actions={slashActions ?? {}} />
      <LinkMenu editor={editor} links={links} placeMenu={placeMenu} />

      <BubbleMenu
        editor={editor}
        options={{ placement: "top" }}
        // Only for real text selections. Without this the formatting toolbar
        // also pops up over a selected diagram or image, where none of the
        // buttons do anything.
        // Text only. A diagram, a card or a board selected as a whole has no
        // words to make bold, and the bar sat on top of the card's own buttons.
        shouldShow={({ editor: instance, from, to }) =>
          from !== to &&
          !instance.state.selection.empty &&
          !(instance.state.selection instanceof NodeSelection)
        }
        className="flex items-center gap-0.5 rounded-lg border border-[var(--fl-border)] bg-[var(--fl-inverse-bg)] p-1 shadow-lg"
      >
        <FormatButton editor={editor} mark="bold" label="Bold" glyph="B" className="font-bold" />
        <FormatButton editor={editor} mark="italic" label="Italic" glyph="I" className="italic" />
        <FormatButton
          editor={editor}
          mark="underline"
          label="Underline"
          glyph="U"
          className="underline underline-offset-2"
        />
        <FormatButton
          editor={editor}
          mark="strike"
          label="Strikethrough"
          glyph="S"
          className="line-through"
        />
        <FormatButton
          editor={editor}
          mark="code"
          label="Inline code"
          glyph="<>"
          className="font-mono text-xs"
        />
        <HighlightPicker editor={editor} />
        {editor.schema.nodes.flashcard && editor.isEditable && (
          <FlashcardButtons
            editor={editor}
            onBlank={() => flashcardsRef.current?.allowBlanks?.()}
          />
        )}
      </BubbleMenu>

      <EditorContent editor={editor} />
    </div>
  );
}

/**
 * Whether two markdown strings are the same document.
 *
 * Trailing blank lines are not content. A note is stored as `# Title\n\n`,
 * while serialising the editor's document back to markdown yields
 * `# Title` — so a byte comparison said the prop and the editor disagreed,
 * every note rebuilt itself from the prop the moment it opened, and that
 * rebuild reset the caret to the end of the title and threw away the undo
 * history. It also fought the caret placement above, which is how it was
 * finally noticed.
 */
function sameMarkdown(a: string, b: string): boolean {
  return a.replace(/\s+$/, "") === b.replace(/\s+$/, "");
}

// ─── Bubble menu button ─────────────────────────────────────────────────────

function FormatButton({
  editor,
  mark,
  label,
  glyph,
  className,
}: {
  editor: Editor;
  mark: "bold" | "italic" | "underline" | "strike" | "code" | "highlight";
  label: string;
  glyph: string;
  className?: string;
}) {
  /**
   * Read live, not at render time.
   *
   * The bubble's buttons used to compute this while `WysiwygEditor` rendered,
   * which happens when the note changes and almost never when the *selection*
   * does. So selecting a bold, highlighted phrase popped up a toolbar with
   * nothing pressed on it: the buttons were reporting the formatting of
   * wherever the caret had been at the last render. There was no way to tell
   * from the toolbar what was already applied to the words in front of you,
   * which is most of what a toolbar is for.
   */
  const active = useEditorState({
    editor,
    selector: ({ editor: instance }) => instance.isActive(mark),
  });

  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={() => {
        const chain = editor.chain().focus();
        switch (mark) {
          case "bold":
            chain.toggleBold().run();
            break;
          case "italic":
            chain.toggleItalic().run();
            break;
          case "underline":
            chain.toggleUnderline().run();
            break;
          case "strike":
            chain.toggleStrike().run();
            break;
          case "code":
            chain.toggleCode().run();
            break;
          case "highlight":
            chain.toggleHighlight().run();
            break;
        }
      }}
      /**
       * `--fl-inverse-text`, not `--fl-elevated`.
       *
       * The bubble sits on `--fl-inverse-bg`, and the inactive glyphs were
       * painted in `--fl-elevated` — a *surface* colour, near-black in the dark
       * theme. Bold, italic, strikethrough and the rest were black letters on a
       * black background: present, clickable, and invisible.
       */
      className={`h-7 min-w-7 rounded px-1.5 text-sm transition ${
        active
          ? "bg-[var(--fl-accent)] text-[var(--fl-accent-contrast)]"
          : "text-[var(--fl-inverse-text)] hover:bg-[var(--fl-inverse-text)]/15"
      } ${className ?? ""}`}
    >
      {glyph}
    </button>
  );
}

// ─── Flashcards from a selection ────────────────────────────────────────────

/**
 * Two ways to turn what is already written into something to remember,
 * without knowing any syntax.
 *
 * **Card** makes a flashcard whose answer is the selection and whose question
 * starts as the heading above it. **Blank** highlights the words, which makes
 * the sentence a fill-in-the-blank card with them hidden.
 */
function FlashcardButtons({ editor, onBlank }: { editor: Editor; onBlank: () => void }) {
  const button =
    "h-7 rounded px-1.5 text-[12px] font-medium text-[var(--fl-inverse-text)] transition hover:bg-[var(--fl-inverse-text)]/15";
  return (
    <span className="flex items-center gap-0.5">
      <span className="mx-0.5 h-4 w-px bg-[var(--fl-inverse-text)]/20" aria-hidden="true" />
      <button
        type="button"
        title="Make a flashcard with this as the answer"
        aria-label="Make a flashcard"
        onClick={() => editor.chain().focus().flashcardFromSelection().run()}
        className={button}
      >
        + Card
      </button>
      <button
        type="button"
        title="Hide these words: the sentence becomes a fill-in-the-blank card"
        aria-label="Make a blank to fill in"
        onClick={() => {
          if (editor.isActive("highlight")) return;
          editor.chain().focus().setHighlight().run();
          onBlank();
        }}
        className={button}
      >
        Blank
      </button>
    </span>
  );
}

// ─── Highlight colours ──────────────────────────────────────────────────────

/**
 * Highlight, in a choice of colours.
 *
 * The button itself does what it always did — toggle a plain highlight, the one
 * that stays `==text==` in the file. The swatches beside it are the rest of the
 * palette, and they are shown rather than hidden behind a menu: five colours
 * take less room than the dropdown that would hold them, and picking a colour
 * should not be two clicks deep.
 */
function HighlightPicker({ editor }: { editor: Editor }) {
  // Live, for the same reason as the buttons above: which colour is on has to
  // be read when the selection moves, not when the document does.
  const state = useEditorState({
    editor,
    selector: ({ editor: instance }) => ({
      active: instance.isActive("highlight"),
      colour:
        HIGHLIGHT_COLOURS.find((candidate) =>
          instance.isActive("highlight", { color: candidate.name }),
        )?.name ?? null,
    }),
  });
  const active = state.active;

  return (
    <span className="flex items-center gap-0.5">
      <FormatButton editor={editor} mark="highlight" label="Highlight" glyph="H" />

      <span className="mx-0.5 h-4 w-px bg-[var(--fl-inverse-text)]/20" aria-hidden="true" />

      {HIGHLIGHT_COLOURS.filter((colour) => colour.name !== DEFAULT_HIGHLIGHT).map((colour) => {
        const on = active && state.colour === colour.name;

        return (
          <button
            key={colour.name}
            type="button"
            title={`${colour.label} highlight`}
            aria-label={`${colour.label} highlight`}
            aria-pressed={on}
            onClick={() => {
              const chain = editor.chain().focus();
              // Clicking the colour already on removes the highlight, which is
              // what a pressed button should do everywhere.
              if (on) chain.unsetHighlight().run();
              else chain.setHighlight({ color: colour.name }).run();
            }}
            className={`h-5 w-5 rounded-full border transition ${
              on
                ? "border-[var(--fl-inverse-text)] ring-2 ring-[var(--fl-inverse-text)]/40"
                : "border-[var(--fl-inverse-text)]/25 hover:border-[var(--fl-inverse-text)]/60"
            }`}
            style={{ backgroundColor: `var(--fl-hl-${colour.name})` }}
          />
        );
      })}
    </span>
  );
}

// ─── Slash menu ─────────────────────────────────────────────────────────────

/** Where the menu sits: under the line being typed, or over it near the bottom of the window. */
const MENU_WIDTH = 360;
const MENU_HEIGHT = 380;
const MENU_GAP = 8;

/**
 * Places the menu beside the line, never on it.
 *
 * The menu used to be positioned against the editor's own box while being
 * drawn inside a padded container, so it landed a line too high — over the
 * very `/` it was answering, hiding what was being typed. It is now fixed to
 * the window at the caret: below the line when there is room, above it when
 * there is not, and kept inside the window sideways.
 */
function placeMenu(caret: { left: number; top: number; bottom: number }): MenuPlace {
  const width = Math.min(MENU_WIDTH, window.innerWidth - MENU_GAP * 2);
  const left = Math.max(MENU_GAP, Math.min(caret.left, window.innerWidth - width - MENU_GAP));
  const roomBelow = window.innerHeight - caret.bottom;
  if (roomBelow < MENU_HEIGHT + MENU_GAP * 2 && caret.top > roomBelow) {
    return { left, bottom: window.innerHeight - caret.top + MENU_GAP };
  }
  return { left, top: caret.bottom + MENU_GAP };
}

function SlashMenu({ editor, actions }: { editor: Editor; actions: ActionContext }) {
  const [state, setState] = useState({ active: false, query: "", from: 0 });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [place, setPlace] = useState<MenuPlace>({ left: 0, top: 0 });
  const listRef = useRef<HTMLDivElement>(null);
  const extras = actions.extras;

  const commands = useMemo(
    () => filterSlashItems(state.query, "rich", extras ?? []),
    [state.query, extras],
  );
  // Headings while browsing; one ranked list once something is typed, where
  // the best match belongs at the top whatever group it is in.
  const sections = useMemo(
    () => (state.query ? [{ group: "", items: commands }] : groupSlashItems(commands)),
    [state.query, commands],
  );

  // Track the slash state on every transaction, and keep the menu at the caret
  // while the page scrolls under it.
  useEffect(() => {
    const reposition = (next: { active: boolean; from: number }) => {
      if (!next.active) return;
      try {
        setPlace(placeMenu(editor.view.coordsAtPos(next.from)));
      } catch {
        // Position can momentarily be out of range during a large edit.
      }
    };
    const update = () => {
      const next = readSlashState(editor);
      setState(next);
      reposition(next);
    };
    const follow = () => reposition(readSlashState(editor));

    editor.on("transaction", update);
    editor.on("focus", update);
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      editor.off("transaction", update);
      editor.off("focus", update);
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [editor]);

  // Reset the highlight whenever the result set changes.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- a reset keyed on the query.
  useEffect(() => setSelectedIndex(0), [state.query]);

  // Keep the highlighted row in view as the arrow keys move through a long list.
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView?.({ block: "nearest" });
  }, [selectedIndex]);

  const highlighted = commands[selectedIndex];
  useMenuAria(
    editor,
    "fl-slash-menu",
    state.active && highlighted ? `fl-slash-${highlighted.id}` : null,
  );

  const run = useCallback(
    (item: SlashItem) => {
      rememberBlock(item.id);
      // Remove the "/query" text before running, so the command applies to a
      // clean block.
      editor
        .chain()
        .focus()
        .deleteRange({ from: state.from, to: state.from + state.query.length + 1 })
        .run();

      const { target } = item;
      if (target.kind === "block") {
        const command = target.definition;
        // Enter inserts a hard break here, so the paragraph the cursor is in is
        // usually several visible lines. A command that replaces the block has
        // to be handed the one line the writer typed the slash on, or it takes
        // every line above it with it.
        if (!command.inline) isolateCurrentLine(editor);

        // Images and links defer to the app, which is the only thing that knows
        // where a file would be stored.
        if (command.id === "image" && actions.requestImage) actions.requestImage();
        else if (command.id === "link" && actions.requestLink) actions.requestLink();
        else command.rich(editor);
      } else {
        const text = insertTextOf(target.action);
        if (text !== null) editor.chain().focus().insertContent(text).run();
        else actions.runExtra?.(target.action.id);
      }

      setState({ active: false, query: "", from: 0 });
    },
    [editor, state, actions],
  );

  // Keyboard navigation is bound at the document level and captured, so it wins
  // over ProseMirror's own arrow-key handling while the menu is open.
  //
  // The handler is registered once per open/close and reads the highlighted row
  // and the run function through refs. Listing them as effect dependencies
  // instead meant the listener was torn down and rebuilt on every arrow key and
  // — because `run` closes over a `state` that changes on every editor
  // transaction — left a window where Enter fired the command that *had* been
  // highlighted rather than the one that is.
  const liveRef = useRef({ commands, selectedIndex, run });
  liveRef.current = { commands, selectedIndex, run };

  useEffect(() => {
    if (!state.active) return;

    const handler = (event: KeyboardEvent) => {
      // Enter while composing Japanese, Chinese or Korean picks the word.
      if (event.isComposing) return;
      const { commands: list, selectedIndex: index, run: exec } = liveRef.current;
      if (list.length === 0) {
        // Nothing matches. Escape still has to close the menu, or the only way
        // out of an empty result set is to delete the query by hand.
        if (event.key === "Escape") {
          event.preventDefault();
          setState({ active: false, query: "", from: 0 });
        }
        return;
      }

      switch (event.key) {
        case "ArrowDown":
          event.preventDefault();
          setSelectedIndex((current) => (current + 1) % list.length);
          break;
        case "ArrowUp":
          event.preventDefault();
          setSelectedIndex((current) => (current - 1 + list.length) % list.length);
          break;
        case "Enter":
        case "Tab": {
          event.preventDefault();
          const command = list[index];
          if (command) exec(command);
          break;
        }
        case "Escape":
          event.preventDefault();
          setState({ active: false, query: "", from: 0 });
          break;
      }
    };

    document.addEventListener("keydown", handler, true);
    return () => document.removeEventListener("keydown", handler, true);
  }, [state.active]);

  if (!state.active) return null;

  const style = {
    left: place.left,
    ...(place.top !== undefined ? { top: place.top } : { bottom: place.bottom }),
  };

  const announcement = (
    <span role="status" className="sr-only">
      {highlighted
        ? `${highlighted.label}, ${selectedIndex + 1} of ${commands.length}`
        : `Nothing matches ${state.query}`}
    </span>
  );

  // An empty result set gets a row saying so rather than the menu disappearing.
  // Vanishing is indistinguishable from the feature not existing, and it is the
  // state a mistyped query lands in most often.
  // With a space in it, it is more likely a sentence than a name mistyped.
  if (commands.length === 0 && state.query.includes(" ")) return null;
  if (commands.length === 0) {
    return (
      <div
        className="fixed z-50 w-[360px] max-w-[calc(100vw-1rem)] rounded-2xl border border-[var(--fl-border)] bg-[var(--fl-surface)] p-1.5 shadow-[var(--fl-shadow-lg)]"
        style={style}
      >
        {announcement}
        <div className="px-3 py-2.5">
          <p className="text-[13px] text-[var(--fl-text)]">
            Nothing matches &ldquo;{state.query}&rdquo;
          </p>
          <p className="mt-0.5 text-[11.5px] text-[var(--fl-muted)]">
            Try heading, table, flashcard, to-do, voice or graph — or press Escape.
          </p>
        </div>
      </div>
    );
  }

  const indexOf = new Map(commands.map((command, index) => [command, index]));

  return (
    <div
      className="fixed z-50 flex max-h-[380px] w-[360px] max-w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-2xl border border-[var(--fl-border)] bg-[var(--fl-surface)] shadow-[var(--fl-shadow-lg)]"
      style={style}
    >
      {announcement}
      <div
        ref={listRef}
        id="fl-slash-menu"
        role="listbox"
        aria-label="Insert block"
        className="min-h-0 flex-1 scroll-py-10 overflow-y-auto px-3 pb-3 pt-2.5"
      >
        {/* Each group is a branch and each block hangs off it, the way the
            folders beside the note are drawn. The line lights up to the row
            the arrow keys are on. */}
        {sections.map((section, at) => (
          <div
            key={`${section.group || "results"}-${section.items[0]?.id}`}
            role="group"
            aria-label={section.group || "Results"}
            className="fl-slash-group relative pt-1.5"
            style={{ "--branch": `var(--fl-line-${"abcd"[at % 4]})` } as React.CSSProperties}
          >
            <span aria-hidden="true" className="fl-footer-dot !top-[0.6875rem] !h-3 !w-3" />
            <div className="pl-6 text-[13px] font-medium leading-[22px] text-[var(--fl-muted)]">
              {section.group || `Matches for “${state.query}”`}
            </div>
            <ul role="presentation" className="fl-twigs ml-[5px] mt-1 [--fl-stem:0.5rem]">
              {section.items.map((command) => {
                const index = indexOf.get(command) ?? 0;
                const on = index === selectedIndex;
                return (
                  <li key={command.id} role="presentation" {...(on ? { "data-along": "" } : {})}>
                    <button
                      id={`fl-slash-${command.id}`}
                      type="button"
                      role="option"
                      aria-selected={on}
                      // Prevent the editor losing focus before the click registers.
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => run(command)}
                      onMouseEnter={() => setSelectedIndex(index)}
                      className={`flex h-8 w-full items-center gap-2.5 rounded-lg px-2 text-left ${
                        on ? "bg-[var(--fl-accent-soft)]" : ""
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-5 w-5 shrink-0 items-center justify-center ${
                          on ? "text-[var(--fl-accent)]" : "text-[var(--fl-muted)]"
                        }`}
                      >
                        {command.icon}
                      </span>
                      <span className="max-w-[60%] shrink-0 truncate text-[14px] text-[var(--fl-text)]">
                        {command.label}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-right text-[12px] text-[var(--fl-muted)]">
                        {command.hint}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <p className="flex shrink-0 justify-between gap-3 border-t border-[var(--fl-border)] px-4 py-2 text-[12px] text-[var(--fl-muted)]">
        <span>
          {commands.length}{" "}
          {commands.length === 1 ? "match" : state.query ? "matches" : "blocks and tools"}
        </span>
        <span>↑↓ to move, Enter to add</span>
      </p>
    </div>
  );
}
