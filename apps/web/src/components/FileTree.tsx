"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { foldForSearch } from "@forkleaf/markdown-engine";
import type { TreeNode } from "@forkleaf/types";
import { announce, resultsLine } from "@/lib/announce";
import { useRowWindow } from "@/hooks/useRowWindow";
import { ContextMenu, useContextMenu, type MenuItem } from "./ContextMenu";

/** Every row's height, in pixels. What lets a long tree draw only what shows. */
const ROW = 30;
/** The gap above the first row and below the last. */
const EDGE = 4;
/** How far in the first level sits, and each one after it, in rem. */
const INDENT = 0.375;
const STEP = 0.85;

/** What a drag in the tree is carrying. */
export interface DragPayload {
  kind: "file" | "folder";
  path: string;
}

export interface FileTreeProps {
  nodes: TreeNode[];
  activePath: string | null;
  onOpen: (path: string) => void;
  onDelete: (path: string) => void;
  onRename: (path: string) => void;
  onCreateIn: (folder: string) => void;
  /** Make a folder inside `parent`. An empty string means the repository root. */
  onCreateFolder: (parent: string) => void;
  onRenameFolder: (path: string) => void;
  onDeleteFolder: (path: string) => void;
  /**
   * Publishes a folder's notes as one linked site.
   *
   * Absent when there is no repository behind this notebook — a local
   * workspace has nowhere to publish to, and an item that always fails is
   * worse than one that is not offered.
   */
  /** Publishes a folder as a book, or as a course website when `asCourse`. */
  onPublishFolder?: ((path: string, asCourse?: boolean) => void) | undefined;
  /** Moves a note to another folder. Called by drag-and-drop within the tree. */
  onMoveNote?: (path: string, toFolder: string) => void;
  /**
   * Moves a folder, and everything under it, into another folder.
   *
   * Notes could be dragged from the start; folders could not, so the one
   * reorganisation people actually want — "this whole subject belongs under
   * that one" — meant making the destination by hand and dragging the notes
   * across one at a time.
   */
  onMoveFolder?: (path: string, toFolder: string) => void;
  /** Asks which folder to move something to, for whoever is not dragging. */
  onMoveTo?: (path: string, kind: "file" | "folder") => void;
  /**
   * Moves a row one step up or down inside its own folder.
   *
   * Given the siblings as the tree is currently drawing them, because the order
   * being recorded is the one the reader can see — not the one the sort mode
   * would have produced from the same nodes.
   */
  onReorder?: (siblings: readonly TreeNode[], path: string, direction: -1 | 1) => void;
  /** Drops a row into the gap above or below one of its own siblings. */
  onReorderTo?: (
    siblings: readonly TreeNode[],
    path: string,
    target: string,
    position: "before" | "after",
  ) => void;
  /** Puts one folder's contents back under the automatic sort. */
  onResetOrder?: (parent: string) => void;
  /** Folders whose contents somebody has arranged by hand. */
  manualFolders?: readonly string[];
  /**
   * Opens a PDF in the panel beside the note, rather than wherever the
   * reader's own preference sends it. Absent when nothing can show one.
   */
  onOpenBeside?: (path: string) => void;
  /** A note's title, so the filter finds it by what it is called inside. */
  titleOf?: (path: string) => string | undefined;
  /** Pins a note to the top of the sidebar, or unpins one already there. */
  onTogglePin?: (path: string) => void;
  /** Paths currently pinned, so the menu can say which way it will go. */
  pinnedPaths?: readonly string[];
  /**
   * Folders to open on arrival, in the order the reader opened them.
   *
   * Undefined means nothing has been remembered for this workspace, which is a
   * first visit rather than a deliberately empty sidebar.
   */
  openFolders?: readonly string[];
  /** Called whenever that set changes, so it can be kept for the next visit. */
  onOpenFoldersChange?: (paths: string[]) => void;
  filter: string;
}

/**
 * The note tree.
 *
 * Folders come from the repository's own directory structure, so what the user
 * sees here is exactly what they would see cloning the repo — no hidden
 * database mapping between the two.
 *
 * Every row is the same shape: a disclosure triangle, an icon, a name. That
 * regularity is the point. The previous version drew four hover buttons on
 * every folder row and two on every file row, which meant the moment a pointer
 * crossed the sidebar the names were pushed aside by a grid of glyphs, and a
 * deep tree — the case folders exist for — was unreadable. The actions all
 * moved to the right-click menu, where they take no space at rest.
 */
export function FileTree({
  nodes,
  activePath,
  onOpen,
  onOpenBeside,
  titleOf,
  onDelete,
  onRename,
  onCreateIn,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onPublishFolder,
  onMoveNote,
  onMoveFolder,
  onMoveTo,
  onReorder,
  onReorderTo,
  onResetOrder,
  manualFolders,
  onTogglePin,
  pinnedPaths,
  openFolders,
  onOpenFoldersChange,
  filter,
}: FileTreeProps) {
  /**
   * Which folders are open, by full path.
   *
   * By path, so opening `a/b` says nothing about `a/c`, and so the state
   * survives the tree being rebuilt underneath it by a refresh from GitHub.
   * Holding it here rather than in each row is also what lets a folder stay
   * open across a re-render that replaces every node object.
   *
   * Seeded from what the reader had open last time, in the order they opened
   * it — a sidebar that forgets is one you have to re-navigate on every visit.
   * Only a workspace with no record at all falls back to opening the top level,
   * because that is a first visit rather than somebody who closed everything.
   */
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(openFolders ?? rootFolders(nodes)),
  );

  /**
   * Records a new open set and reports it outwards, so it can be remembered
   * for next time.
   *
   * Both together, and never from inside a `setExpanded` updater: React is
   * free to run an updater during a later render pass rather than where it was
   * queued, and a parent's `setState` reached from there is an update to one
   * component while another is rendering — which React refuses, and which it
   * only started refusing out loud once anything else in here set state during
   * render.
   */
  const remember = useCallback(
    (next: Set<string>) => {
      setExpanded(next);
      onOpenFoldersChange?.([...next]);
    },
    [onOpenFoldersChange],
  );
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  /**
   * What is currently being dragged.
   *
   * Held here rather than read from the drag event because `dataTransfer` is
   * write-only during `dragover` — the browser will not let a page read the
   * payload until the drop, precisely so a page cannot snoop on a drag from
   * another application. Without it, a folder row cannot tell whether the
   * thing hovering over it is one of its own descendants, and so cannot refuse
   * a move that would rename a folder to a path inside itself.
   */
  const [dragging, setDragging] = useState<DragPayload | null>(null);

  const canDropOn = useCallback(
    (folder: string) => {
      if (!dragging) return false;
      if (dragging.kind === "file")
        return Boolean(onMoveNote) && dirnameOf(dragging.path) !== folder;
      if (!onMoveFolder) return false;
      // Not into itself, not into its own descendant, not where it already is.
      return (
        folder !== dragging.path &&
        !folder.startsWith(`${dragging.path}/`) &&
        dirnameOf(dragging.path) !== folder
      );
    },
    [dragging, onMoveNote, onMoveFolder],
  );

  const drop = useCallback(
    (folder: string) => {
      const payload = dragging;
      setDragging(null);
      setDropTarget(null);
      if (!payload || !canDropOn(folder)) return;

      if (payload.kind === "file") onMoveNote?.(payload.path, folder);
      else onMoveFolder?.(payload.path, folder);
    },
    [dragging, canDropOn, onMoveNote, onMoveFolder],
  );
  /**
   * The gap a reordering drag is currently hovering, if any.
   *
   * Separate from `dropTarget`, which means "into this folder". One drag can
   * mean either — the middle of a row moves the thing inside, the top and
   * bottom edges move it above or below — and the two need different feedback:
   * a ring around a folder, or a line between two rows.
   */
  const [reorderTarget, setReorderTarget] = useState<{
    path: string;
    position: "before" | "after";
  } | null>(null);

  /**
   * Reordering is only offered against a row's own siblings.
   *
   * Dragging across folders already means something — move it there — and a
   * gesture that meant "move" or "reorder" depending on which quarter of which
   * row you released over would be a gesture nobody could aim.
   *
   * It is also off while a filter is typed: the rows on screen are then a
   * subset in filtered order, and recording that as the folder's order would
   * write down positions for notes the reader cannot currently see.
   */
  const canReorderWith = useCallback(
    (path: string) =>
      Boolean(onReorderTo) &&
      !filter &&
      dragging !== null &&
      dragging.path !== path &&
      dirnameOf(dragging.path) === dirnameOf(path),
    [onReorderTo, filter, dragging],
  );

  const dropBeside = useCallback(
    (target: string, position: "before" | "after") => {
      const payload = dragging;
      setDragging(null);
      setDropTarget(null);
      setReorderTarget(null);
      if (!payload || !onReorderTo) return;

      onReorderTo(siblingsOf(nodes, target), payload.path, target, position);
    },
    [dragging, onReorderTo, nodes],
  );

  const { menu, open: openMenu, close: closeMenu } = useContextMenu<TreeNode>();

  const visible = useMemo(
    () => (filter ? filterTree(nodes, foldForSearch(filter), titleOf ?? noTitle) : nodes),
    [nodes, filter, titleOf],
  );

  const toggle = useCallback(
    (path: string) => {
      const next = new Set(expanded);
      // Deleted and re-added rather than left in place, so the record keeps
      // the order folders were opened in.
      next.delete(path);
      if (!expanded.has(path)) next.add(path);
      remember(next);
    },
    [expanded, remember],
  );

  /** Opening a folder before creating something in it, so the result is visible. */
  const reveal = useCallback(
    (path: string) => {
      remember(new Set(expanded).add(path));
    },
    [expanded, remember],
  );

  /**
   * Opens every folder above whichever note is selected.
   *
   * A note made from the "New note" button, the ⌘⌥N shortcut or the folder
   * menu became the selected note and was then invisible: it had landed inside
   * a folder that was shut, and nothing in the sidebar said so. People went
   * looking for a file they had just watched the app claim to create. Only the
   * right-click menu opened its folder first, and only the one folder it was
   * aimed at.
   *
   * Selecting a note is the moment to show where it lives, whether it arrived
   * by being created, opened from ⌘K, or followed through a link.
   *
   * Adjusted during render against the last path revealed, rather than in an
   * effect, so the tree is drawn open on the first pass — an effect would draw
   * the shut tree first and open it a frame later. It is deliberately not
   * reported through `onOpenFoldersChange`: what is remembered for next time
   * is the set of folders the reader chose to open, and this is the app
   * pointing at something rather than the reader opening it. Closing a
   * revealed folder therefore sticks, which it would not if the open state
   * were simply derived from the selection.
   */
  const [revealedFor, setRevealedFor] = useState<string | null>(null);

  if (activePath !== revealedFor) {
    setRevealedFor(activePath);
    const ancestors = ancestorsOf(activePath ?? "");

    if (ancestors.some((folder) => !expanded.has(folder))) {
      const next = new Set(expanded);
      // Re-added rather than left where they were, so the set still reads as
      // "most recently opened last".
      for (const folder of ancestors) {
        next.delete(folder);
        next.add(folder);
      }
      setExpanded(next);
    }
  }

  /**
   * Move up, move down, and put it back — the same three on a note and on a
   * folder, because "these two are the wrong way round" is the same complaint
   * whichever kind of row it is about.
   *
   * In the menu rather than only on the drag, so the order is reachable from
   * the keyboard: a tree that can only be arranged by dragging is a tree some
   * people cannot arrange at all.
   */
  const orderItems = useCallback(
    (node: TreeNode): MenuItem[] => {
      if (!onReorder || filter) return [];

      const siblings = siblingsOf(nodes, node.path);
      const index = siblings.findIndex((sibling) => sibling.path === node.path);
      if (index === -1 || siblings.length < 2) return [];

      const parent = dirnameOf(node.path);
      const arranged = manualFolders?.includes(parent) ?? false;

      return [
        ...(index > 0
          ? [{ label: "Move up", onSelect: () => onReorder(siblings, node.path, -1) }]
          : []),
        ...(index < siblings.length - 1
          ? [{ label: "Move down", onSelect: () => onReorder(siblings, node.path, 1) }]
          : []),
        ...(arranged && onResetOrder
          ? [
              {
                label: parent ? `Reset order in ${nameOf(parent)}` : "Reset order",
                onSelect: () => onResetOrder(parent),
              },
            ]
          : []),
      ];
    },
    [onReorder, onResetOrder, manualFolders, filter, nodes],
  );

  const menuItems = useMemo((): MenuItem[] => {
    if (!menu) return [];
    const node = menu.target;

    if (node.kind === "folder") {
      return [
        {
          label: "New note here",
          onSelect: () => {
            reveal(node.path);
            onCreateIn(node.path);
          },
        },
        {
          label: "New subfolder",
          onSelect: () => {
            reveal(node.path);
            onCreateFolder(node.path);
          },
        },
        ...orderItems(node),
        ...(onPublishFolder
          ? [
              {
                label: "Publish as book…",
                onSelect: () => onPublishFolder(node.path),
              },
              {
                label: "Publish as course website…",
                onSelect: () => onPublishFolder(node.path, true),
              },
            ]
          : []),
        ...(onMoveTo
          ? [{ label: "Move to folder…", onSelect: () => onMoveTo(node.path, "folder") }]
          : []),
        { label: "Rename folder…", onSelect: () => onRenameFolder(node.path) },
        {
          label: "Delete folder",
          destructive: true,
          onSelect: () => onDeleteFolder(node.path),
        },
      ];
    }

    const pinned = pinnedPaths?.includes(node.path) ?? false;

    return [
      { label: "Open", onSelect: () => onOpen(node.path) },
      // A PDF has two useful ways to open, and which one somebody wants
      // depends on what they are about to do — read it, or write from it. The
      // row click takes the default; the menu offers the other one.
      ...(isPdf(node.path) && onOpenBeside
        ? [{ label: "Open beside this note", onSelect: () => onOpenBeside(node.path) }]
        : []),
      ...(onTogglePin
        ? [
            {
              label: pinned ? "Unpin from top" : "Pin to top",
              onSelect: () => onTogglePin(node.path),
            },
          ]
        : []),
      ...orderItems(node),
      ...(onMoveTo
        ? [{ label: "Move to folder…", onSelect: () => onMoveTo(node.path, "file") }]
        : []),
      { label: "Rename…", onSelect: () => onRename(node.path) },
      { label: "Delete note", destructive: true, onSelect: () => onDelete(node.path) },
    ];
  }, [
    menu,
    reveal,
    orderItems,
    onCreateIn,
    onCreateFolder,
    onRenameFolder,
    onDeleteFolder,
    onPublishFolder,
    onOpen,
    onOpenBeside,
    onRename,
    onDelete,
    onMoveTo,
    onTogglePin,
    pinnedPaths,
  ]);

  /** The tree as the list of rows it is drawn as, folders opened out. */
  const rows = useMemo(
    // A search should reveal matches inside collapsed folders.
    () => rowsOf(visible, expanded, filter.length > 0),
    [visible, expanded, filter],
  );
  const trail = useMemo(() => trailTo(rows, activePath), [rows, activePath]);
  const { listRef, range, reveal: scrollToRow } = useRowWindow(rows.length, ROW);

  /**
   * Brings the selected row into view.
   *
   * Opening its folders is only half of "show me where it is": in a repository
   * of any size the row it just revealed is as likely as not below the fold,
   * and a sidebar that has scrolled somewhere else entirely still looks like
   * nothing happened. The scroll is left alone when the row is already on
   * screen, so selecting a visible note does not jump the tree, and it happens
   * once per selection, so scrolling away afterwards sticks.
   */
  const shownFor = useRef<string | null>(null);
  useEffect(() => {
    if (shownFor.current === activePath) return;
    const index = activePath ? rows.findIndex((row) => row.node.path === activePath) : -1;
    if (index === -1) return;
    shownFor.current = activePath;
    scrollToRow(index);
  }, [activePath, rows, scrollToRow]);

  /**
   * The row the keyboard is on.
   *
   * One Tab reaches the tree and the arrows move in it, as in any file
   * manager; with every row a stop of its own, a hundred notes were a hundred
   * presses of Tab on the way to the text.
   */
  const [cursor, setCursor] = useState<string | null>(null);
  const solid = useMemo(() => rows.filter((row) => !row.empty), [rows]);
  const at = Math.max(
    0,
    solid.findIndex((row) => row.node.path === (cursor ?? activePath)),
  );
  const current = solid[at]?.node.path ?? null;

  // Focus follows once the row is drawn: in a long tree it may not be yet.
  const wanted = useRef<string | null>(null);
  useEffect(() => {
    if (!wanted.current) return;
    const row = [...(listRef.current?.querySelectorAll<HTMLElement>("[data-tree-row]") ?? [])].find(
      (element) => element.dataset.treeRow === wanted.current,
    );
    if (!row) return;
    wanted.current = null;
    row.focus({ preventScroll: true });
  });

  const goTo = (path: string | undefined) => {
    if (path === undefined) return;
    wanted.current = path;
    setCursor(path);
    scrollToRow(rows.findIndex((row) => row.node.path === path && !row.empty));
  };

  const onTreeKey = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (!(event.target instanceof HTMLElement)) return;
    // The focused row itself, not the remembered one, which can be a step late.
    const focused = event.target.dataset.treeRow;
    const here = solid.findIndex((one) => one.node.path === focused);
    const row = solid[here];
    if (!row) return;
    const { path, kind } = row.node;
    const isFolder = kind === "folder";

    if (event.key === "ArrowDown") goTo(solid[here + 1]?.node.path);
    else if (event.key === "ArrowUp") goTo(solid[here - 1]?.node.path);
    else if (event.key === "Home") goTo(solid[0]?.node.path);
    else if (event.key === "End") goTo(solid.at(-1)?.node.path);
    else if (event.key === "ArrowRight" && isFolder) {
      if (!row.open) toggle(path);
      else if (solid[here + 1]?.depth === row.depth + 1) goTo(solid[here + 1]?.node.path);
    } else if (event.key === "ArrowLeft") {
      if (isFolder && row.open) toggle(path);
      else if (row.depth > 0) goTo(dirnameOf(path));
    } else if (event.key === "F2") (isFolder ? onRenameFolder : onRename)(path);
    else if (event.key === "Delete") (isFolder ? onDeleteFolder : onDelete)(path);
    else if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
      const box = event.target.getBoundingClientRect();
      openMenu(
        { clientX: box.left + 24, clientY: box.bottom, preventDefault: () => undefined },
        row.node,
      );
    } else return;
    event.preventDefault();
  };

  useEffect(() => {
    if (filter) announce(resultsLine(visible.length, filter), 700);
  }, [visible.length, filter]);

  if (visible.length === 0) {
    return (
      <p className="px-3 py-6 text-center text-xs text-[var(--fl-muted)]">
        {filter ? `Nothing matches “${filter}”.` : "No notes yet."}
      </p>
    );
  }

  return (
    <>
      <ul
        ref={listRef}
        role="tree"
        aria-label="Notes"
        onKeyDown={onTreeKey}
        style={range ? { height: rows.length * ROW + EDGE * 2 } : undefined}
        // Dropping on the empty space below the tree moves the dragged thing
        // to the root, which is otherwise only reachable by dragging onto a
        // folder that happens to be at the top level. It grows a ring while a
        // drag is in flight, because an invisible drop target is one nobody
        // finds — the space below the tree looks like padding, not a
        // destination.
        className={`relative min-h-full py-1 ${
          dragging && dropTarget === "" && canDropOn("")
            ? "rounded-lg bg-[var(--fl-elevated)]/40 ring-1 ring-inset ring-[var(--fl-accent)]"
            : ""
        }`}
        // Only what was aimed at the empty space itself. Rows stop their own
        // events, but a row that refuses a drop never calls `preventDefault`,
        // so without the target check the browser would deliver that drop here
        // instead and the tree's own refusal would be overturned by its parent.
        onDragOver={(event) => {
          if (event.target !== event.currentTarget || !canDropOn("")) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setDropTarget("");
        }}
        onDragLeave={(event) => {
          if (event.target === event.currentTarget) setDropTarget(null);
        }}
        onDrop={(event) => {
          if (event.target !== event.currentTarget) return;
          event.preventDefault();
          drop("");
        }}
      >
        {rows.map((row, index) => {
          const { node } = row;
          // The row in flight stays, however far the list scrolls under it: a
          // browser drops a drag whose element has gone.
          if (range && (index < range.start || index >= range.end) && node.path !== dragging?.path)
            return null;

          const isFolder = node.kind === "folder";
          return (
            <TreeRow
              key={row.empty ? `${node.path}/` : node.path}
              node={node}
              depth={row.depth}
              position={row.position}
              siblings={row.siblings}
              open={row.open}
              empty={row.empty}
              branches={row.branches}
              through={trail[index]?.through ?? 0}
              onTrail={trail[index]?.on ?? false}
              trailGoesOn={trail[index]?.goesOn ?? false}
              top={range ? index * ROW + EDGE : null}
              active={!isFolder && node.path === activePath}
              tabbable={!row.empty && node.path === current}
              onFocused={setCursor}
              dropping={isFolder && dropTarget === node.path && canDropOn(node.path)}
              // Dimmed while it is the thing in flight, so a drag over a deep
              // tree still says which row left. A folder dims along with
              // everything inside it.
              lifted={
                dragging !== null &&
                (dragging.path === node.path || node.path.startsWith(`${dragging.path}/`))
              }
              insertion={reorderTarget?.path === node.path ? reorderTarget.position : null}
              onToggle={toggle}
              onOpen={onOpen}
              onContextMenu={openMenu}
              onDragging={setDragging}
              canDropOn={canDropOn}
              onDrop={drop}
              onDropTarget={setDropTarget}
              canReorderWith={canReorderWith}
              onReorderTarget={setReorderTarget}
              onDropBeside={dropBeside}
            />
          );
        })}
      </ul>

      {menu && (
        <ContextMenu
          position={menu.position}
          items={menuItems}
          onClose={closeMenu}
          label={`Actions for ${nameOf(menu.target.path)}`}
        />
      )}
    </>
  );
}

// ─── One row ────────────────────────────────────────────────────────────────

interface TreeRowProps {
  node: TreeNode;
  depth: number;
  /** Its place among its siblings, from 1, and how many there are. */
  position: number;
  siblings: number;
  open: boolean;
  /** The line saying a folder has nothing in it, rather than a file or folder. */
  empty: boolean;
  /** The lines to its left. See `Branches`. */
  branches: string;
  through: number;
  onTrail: boolean;
  trailGoesOn: boolean;
  /** Where a windowed tree puts it; null when rows simply follow each other. */
  top: number | null;
  active: boolean;
  /** The one row Tab stops at. */
  tabbable: boolean;
  onFocused: (path: string) => void;
  dropping: boolean;
  lifted: boolean;
  /** Which side of this row a drop would land on, while one is hovering. */
  insertion: "before" | "after" | null;
  onToggle: (path: string) => void;
  onOpen: (path: string) => void;
  onContextMenu: (
    event: { clientX: number; clientY: number; preventDefault: () => void },
    node: TreeNode,
  ) => void;
  onDragging: (payload: DragPayload | null) => void;
  canDropOn: (folder: string) => boolean;
  onDrop: (folder: string) => void;
  onDropTarget: (path: string | null) => void;
  /** Whether a drag hovering this row could be reordered against it. */
  canReorderWith: (path: string) => boolean;
  onReorderTarget: (target: { path: string; position: "before" | "after" } | null) => void;
  onDropBeside: (target: string, position: "before" | "after") => void;
}

/** How far a finger goes sideways, in pixels, for it to be a swipe. */
const SWIPE = 60;

/**
 * Memoised, and told only about itself.
 *
 * Whether it is open, selected or under a drag arrives as a yes or no rather
 * than as the whole tree's state, so opening one folder redraws one row.
 */
const TreeRow = memo(function TreeRow({
  node,
  depth,
  position,
  siblings,
  open,
  empty,
  branches,
  through,
  onTrail,
  trailGoesOn,
  top,
  active,
  tabbable,
  onFocused,
  dropping,
  lifted,
  insertion,
  onToggle,
  onOpen,
  onContextMenu,
  onDragging,
  canDropOn,
  onDrop,
  onDropTarget,
  canReorderWith,
  onReorderTarget,
  onDropBeside,
}: TreeRowProps) {
  const isFolder = node.kind === "folder";
  /** Where a finger came down, to tell a swipe from a scroll. */
  const touch = useRef<{ x: number; y: number } | null>(null);
  const dropFolder = isFolder ? node.path : dirnameOf(node.path);

  /**
   * Which of the two things a drop on this row means.
   *
   * The top and bottom fifth of a row are the gaps between rows, and a release
   * there puts the dragged thing above or below this one. Everything in
   * between is the row itself, which for a folder means "inside it".
   *
   * A fifth rather than a third: the middle of the row is by far the more
   * common intent, and edges wide enough to be easy to hit are edges that
   * swallow the drop somebody meant for the folder.
   */
  const intentAt = useCallback(
    (event: React.DragEvent<HTMLDivElement>): "before" | "after" | "into" => {
      if (!canReorderWith(node.path)) return "into";

      const box = event.currentTarget.getBoundingClientRect();
      // jsdom reports every box as zero-sized, and every point in a zero-high
      // row is on both its edges. Reordering needs real layout to aim, so with
      // none it is simply not offered.
      if (box.height === 0) return "into";

      const offset = (event.clientY - box.top) / box.height;
      if (offset <= 0.2) return "before";
      if (offset >= 0.8) return "after";

      // A note is not a folder, so the middle of one cannot mean "inside it".
      // Rather than refuse the drop, it lands beside — which is what dropping
      // a note onto a note in an arranged folder plainly means.
      return isFolder ? "into" : offset < 0.5 ? "before" : "after";
    },
    [canReorderWith, node.path, isFolder],
  );

  // The whole row is one indent step deeper than its parent. Every row reserves
  // the triangle's width whether or not it has one, so names line up in a
  // column instead of stepping raggedly in and out.
  //
  // The step grew along with the rows: at the old 0.75rem, a name set two
  // levels deep sat almost under its grandparent, and the nesting had to be
  // inferred from the chevrons rather than seen.
  const indent = INDENT + depth * STEP;

  // Positioned either way: the lines are placed within their row. Without it an
  // "Empty" row's line was drawn at the top of the tree, over the first folder.
  const place: React.CSSProperties =
    top === null
      ? { height: ROW, position: "relative" }
      : { height: ROW, position: "absolute", insetInline: 0, top };

  if (empty) {
    return (
      <li role="none" style={place}>
        <Branches branches={branches} through={through} end="text" />
        <p
          style={{ paddingLeft: `${indent + 1.5}rem` }}
          className="py-[5px] text-[12.5px] italic text-[var(--fl-muted)]"
        >
          Empty
        </p>
      </li>
    );
  }

  return (
    <li
      role="treeitem"
      aria-level={depth + 1}
      aria-posinset={position}
      aria-setsize={siblings}
      aria-expanded={isFolder ? open : undefined}
      aria-selected={active}
      style={place}
    >
      <div
        className={`group relative flex items-center rounded-md pr-1.5 transition-colors ${
          lifted ? "opacity-40" : ""
        } ${
          dropping
            ? "bg-[var(--fl-elevated)] ring-1 ring-inset ring-[var(--fl-accent)]"
            : active
              ? "bg-[var(--fl-elevated)]"
              : "hover:bg-[var(--fl-elevated)]"
        }`}
        style={{ paddingLeft: `${indent}rem` }}
        // A swipe to the left opens what the three dots open.
        onTouchStart={(event) => {
          const finger = event.touches[0];
          touch.current =
            finger && event.touches.length === 1 ? { x: finger.clientX, y: finger.clientY } : null;
        }}
        onTouchEnd={(event) => {
          const from = touch.current;
          const finger = event.changedTouches[0];
          touch.current = null;
          if (!from || !finger) return;
          const across = from.x - finger.clientX;
          if (across < SWIPE || Math.abs(finger.clientY - from.y) > across / 2) return;
          // Otherwise the lifted finger also counts as a tap on the row.
          event.preventDefault();
          onContextMenu(
            { clientX: finger.clientX, clientY: finger.clientY, preventDefault: () => undefined },
            node,
          );
        }}
        // Both kinds drag. `dataTransfer` still carries the path, because a
        // drag that sets nothing is refused outright by some browsers and
        // because it makes the payload legible to anything else listening.
        draggable
        onDragStart={(event) => {
          event.stopPropagation();
          event.dataTransfer.setData("text/plain", node.path);
          event.dataTransfer.effectAllowed = "move";
          onDragging({ kind: isFolder ? "folder" : "file", path: node.path });
        }}
        // Fires whether the drag ended in a drop, outside the window, or on
        // Escape — without it, a cancelled drag leaves every row dimmed.
        onDragEnd={() => {
          onDragging(null);
          onDropTarget(null);
          onReorderTarget(null);
        }}
        // Where a drop on this row lands. A folder takes things inside it; a
        // note stands for the folder it is in, which is what dropping "next to
        // this note" plainly means and what every file manager does.
        //
        // Both branches stop propagation whether or not the drop is allowed.
        // Without that, a drop this row refuses keeps bubbling to the tree's
        // root handler, which accepts everything — so dragging a note onto the
        // folder it already lives in quietly moved it to the top of the
        // repository instead of doing nothing.
        onDragOver={(event) => {
          event.stopPropagation();
          const intent = intentAt(event);

          if (intent !== "into") {
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            onDropTarget(null);
            onReorderTarget({ path: node.path, position: intent });
            return;
          }

          onReorderTarget(null);
          if (!canDropOn(dropFolder)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          onDropTarget(dropFolder);
        }}
        onDragLeave={(event) => {
          event.stopPropagation();
          onDropTarget(null);
          onReorderTarget(null);
        }}
        onDrop={(event) => {
          event.stopPropagation();
          const intent = intentAt(event);

          if (intent !== "into") {
            event.preventDefault();
            onDropBeside(node.path, intent);
            return;
          }

          if (!canDropOn(dropFolder)) return;
          event.preventDefault();
          onDrop(dropFolder);
        }}
      >
        <Branches
          branches={branches}
          through={through}
          end={isFolder ? "folder" : "note"}
          opens={open}
          onTrail={onTrail}
          trailGoesOn={trailGoesOn}
        />

        {/* Where a release right now would put it. A line in the gap rather
            than a highlight on the row, because "between these two" is what
            the drop means and a highlighted row says "into this one". */}
        {insertion && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-1 h-[2px] rounded-full bg-[var(--fl-accent)] ${
              insertion === "before" ? "top-0" : "bottom-0"
            }`}
          />
        )}

        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={(event) => {
            event.stopPropagation();
            if (isFolder) onToggle(node.path);
          }}
          className={`flex h-[30px] w-[18px] shrink-0 items-center justify-center text-[var(--fl-muted)] ${
            isFolder ? "hover:text-[var(--fl-text)]" : "pointer-events-none opacity-0"
          }`}
        >
          {/* A stroked chevron. The solid triangle it replaces was the only
              filled glyph in the sidebar, so it read as heavier than the folder
              and the file beside it and pulled the eye to the least important
              thing in the row. */}
          <svg
            viewBox="0 0 12 12"
            className={`h-[11px] w-[11px] transition-transform duration-150 ${open ? "rotate-90" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4.5 2.5 8 6l-3.5 3.5" />
          </svg>
        </button>

        <button
          type="button"
          onClick={() => (isFolder ? onToggle(node.path) : onOpen(node.path))}
          onContextMenu={(event) => onContextMenu(event, node)}
          data-tree-row={node.path}
          tabIndex={tabbable ? 0 : -1}
          onFocus={() => onFocused(node.path)}
          title={node.path}
          className="flex min-w-0 flex-1 items-center gap-2 py-[5px] pl-0.5 text-left"
        >
          <span
            className={`shrink-0 ${active ? "text-[var(--fl-accent)]" : "text-[var(--fl-muted)]"}`}
          >
            {isFolder ? (
              <FolderGlyph open={open} />
            ) : isPdf(node.path) ? (
              <PdfGlyph />
            ) : (
              <FileGlyph />
            )}
          </span>
          <span
            className={`truncate text-[14px] leading-[1.35] ${
              active
                ? "font-medium text-[var(--fl-text)]"
                : isFolder
                  ? "text-[var(--fl-text)]"
                  : "text-[var(--fl-muted)]"
            }`}
          >
            {isFolder ? node.name : node.name.replace(/\.mdx?$/i, "")}
          </span>
        </button>

        {/* The right-click menu, for a finger or a keyboard. */}
        <button
          type="button"
          tabIndex={tabbable ? 0 : -1}
          aria-label={`Actions for ${node.name}`}
          aria-haspopup="menu"
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            onContextMenu(
              { clientX: box.left, clientY: box.bottom, preventDefault: () => undefined },
              node,
            );
          }}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--fl-muted)] opacity-0 hover:bg-[var(--fl-border)] hover:text-[var(--fl-text)] focus-visible:opacity-100 group-hover:opacity-100 pointer-coarse:h-[30px] pointer-coarse:w-9 pointer-coarse:opacity-100"
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            <circle cx="3.5" cy="8" r="1.3" />
            <circle cx="8" cy="8" r="1.3" />
            <circle cx="12.5" cy="8" r="1.3" />
          </svg>
        </button>
      </div>
    </li>
  );
});

// ─── Branches ───────────────────────────────────────────────────────────────

/** The middle of a chevron, in a row whose root font is 16px. */
const chevronAt = (depth: number) => (INDENT + depth * STEP) * 16 + 9;

/**
 * The tree drawn the way a git history is: an open folder is a branch, and a
 * note is a commit on it.
 *
 * The lines are quiet but for one. The way from the root to the open note is in
 * the accent, so where you are can be followed up the tree at a glance.
 */
const Branches = memo(function Branches({
  branches,
  through,
  end,
  opens = false,
  onTrail = false,
  trailGoesOn = false,
}: {
  /** One mark per level above this row: "1" where that level carries on below. */
  branches: string;
  /** The level whose line passes this row on its way to the open note, or 0. */
  through: number;
  end: "folder" | "note" | "text";
  /** Whether a branch starts here. */
  opens?: boolean;
  /** Whether this row is the open note, or a folder it is in. */
  onTrail?: boolean;
  trailGoesOn?: boolean;
}) {
  const depth = branches.length;
  // A note in no folder is a commit on no branch: a dot, and no line.
  if (depth === 0 && !opens && end !== "note") return null;

  const width = chevronAt(depth) + 9;
  const middle = ROW / 2;
  const x = chevronAt(depth - 1);
  const tip = chevronAt(depth) - (end === "folder" ? 7 : end === "note" ? 3 : 0);
  const turn = `M${x} 0V${middle - 6}Q${x} ${middle} ${x + 6} ${middle}H${tip}`;
  const start = `M${chevronAt(depth)} ${middle + 8}V${ROW}`;

  let quiet = opens ? start : "";
  for (let level = 1; level <= depth; level++) {
    if (branches[level - 1] === "1") quiet += `M${chevronAt(level - 1)} 0V${ROW}`;
  }
  if (depth > 0) quiet += turn;

  let lit = "";
  if (through > 0) lit += `M${chevronAt(through - 1)} 0V${ROW}`;
  if (onTrail && depth > 0) lit += turn;
  if (trailGoesOn) lit += start;

  return (
    <svg
      aria-hidden="true"
      data-branches={branches}
      viewBox={`0 0 ${width} ${ROW}`}
      preserveAspectRatio="none"
      className="pointer-events-none absolute left-0 top-0"
      style={{ width: `${width / 16}rem`, height: ROW }}
      fill="none"
      strokeWidth="1.5"
    >
      <path d={quiet} stroke="var(--fl-border-strong)" />
      {lit && <path d={lit} stroke="var(--fl-accent)" data-lit="" />}
      {end === "note" && (
        <circle
          cx={chevronAt(depth)}
          cy={middle}
          r={onTrail ? 3.25 : 2.5}
          stroke={onTrail ? "var(--fl-accent)" : "var(--fl-border-strong)"}
          fill={onTrail ? "var(--fl-accent)" : "none"}
        />
      )}
    </svg>
  );
});

// ─── Glyphs ─────────────────────────────────────────────────────────────────

function FolderGlyph({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-[17px] w-[17px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* One tab-and-body folder, drawn the same whether it is open or shut.
          The old open state was a splayed perspective shape with a different
          silhouette and a different optical weight, so expanding a folder made
          the row visibly jump. The chevron beside it already says which state
          it is in; the icon only has to say "folder". */}
      <path
        className="fl-tint"
        d="M2 12.4V4.4a.9.9 0 0 1 .9-.9h2.7l1.4 1.6h6.1a.9.9 0 0 1 .9.9v6.4a.9.9 0 0 1-.9.9H2.9a.9.9 0 0 1-.9-.9Z"
      />
      {open && <path d="M2.3 6.9h11.4" />}
    </svg>
  );
}

/** True for a row that opens in the reader rather than the editor. */
function isPdf(path: string): boolean {
  return /\.pdf$/i.test(path);
}

/**
 * A page with a corner turned down, for a document ForkLeaf reads but does not
 * write.
 *
 * Deliberately close to the note glyph rather than a red "PDF" badge. The
 * distinction the sidebar needs to draw is "this one opens somewhere else",
 * which a different silhouette carries at 17 pixels; a brand colour would make
 * the one row in the tree that is not a note the loudest thing in it.
 */
function PdfGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-[17px] w-[17px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        className="fl-tint"
        d="M3.6 2.6h5.3l3.5 3.5v7.3a.9.9 0 0 1-.9.9H3.6a.9.9 0 0 1-.9-.9V3.5a.9.9 0 0 1 .9-.9Z"
      />
      <path d="M8.9 2.6v3.5h3.5" />
      {/* Dense ruling: a typeset page, rather than a note's two written lines. */}
      <path d="M5.2 8.4h5.6M5.2 10.3h5.6M5.2 12.2h3.6" />
    </svg>
  );
}

function FileGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-[17px] w-[17px]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* A page with writing on it. The previous glyph was an empty sheet with
          a folded corner — the icon for "a file", in a sidebar where every row
          is a file and the only useful thing an icon can say is what kind. Two
          ruled lines say "a note" at 15px, which is the distinction that
          matters next to a folder. */}
      <path
        className="fl-tint"
        d="M3.6 2.6h5.3l3.5 3.5v7.3a.9.9 0 0 1-.9.9H3.6a.9.9 0 0 1-.9-.9V3.5a.9.9 0 0 1 .9-.9Z"
      />
      <path d="M8.9 2.6v3.5h3.5" />
      <path d="M5.4 9.1h5.2M5.4 11.4h3.4" />
    </svg>
  );
}

// ─── Helpers ────────────────────────────────────────────────────────────────

interface Row {
  node: TreeNode;
  depth: number;
  position: number;
  siblings: number;
  open: boolean;
  empty: boolean;
  /** One mark per level above it: "1" where that level carries on below. */
  branches: string;
}

/** The tree, folders opened out, as the flat list it is drawn as. */
function rowsOf(nodes: readonly TreeNode[], expanded: Set<string>, openAll: boolean): Row[] {
  const rows: Row[] = [];

  const walk = (list: readonly TreeNode[], depth: number, above: string) => {
    list.forEach((node, index) => {
      const open = node.kind === "folder" && (openAll || expanded.has(node.path));
      // The top level has no line of its own: nothing is above it to branch from.
      const branches = depth === 0 ? "" : above + (index < list.length - 1 ? "1" : "0");
      const row = {
        node,
        depth,
        position: index + 1,
        siblings: list.length,
        open,
        empty: false,
        branches,
      };
      rows.push(row);
      if (!open) return;
      if (node.children?.length) walk(node.children, depth + 1, branches);
      else rows.push({ ...row, empty: true, branches: `${branches}0` });
    });
  };

  walk(nodes, 0, "");
  return rows;
}

/** What each row draws of the line from the root to the open note. */
interface Trail {
  /** The row is the note, or a folder it is in. */
  on: boolean;
  /** And the line leaves it for the next one down. */
  goesOn: boolean;
  /** The level whose line passes the row by, or 0. */
  through: number;
}

function trailTo(rows: readonly Row[], path: string | null): Trail[] {
  if (!path) return [];

  // One row per level, in order: the tree lists a folder before what is in it.
  const stops = rows.flatMap((row, index) =>
    !row.empty && (row.node.path === path || path.startsWith(`${row.node.path}/`)) ? [index] : [],
  );

  return rows.map((_, index) => {
    const next = stops.findIndex((stop) => stop > index);
    const on = stops.includes(index);
    return { on, goesOn: on && next !== -1, through: on || next < 1 ? 0 : next };
  });
}

/** The folder a path sits in. `""` for anything at the repository root. */
function dirnameOf(path: string): string {
  const cut = path.lastIndexOf("/");
  return cut === -1 ? "" : path.slice(0, cut);
}

/** The last segment of a path, for naming a folder in a menu item. */
function nameOf(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/**
 * The list a path sits in — its parent's children, or the top level.
 *
 * Read from the whole tree rather than the filtered one, because the order
 * being written down is the folder's, not the search result's.
 */
function siblingsOf(nodes: readonly TreeNode[], path: string): TreeNode[] {
  const parent = dirnameOf(path);
  if (parent === "") return [...nodes];

  const find = (list: readonly TreeNode[]): TreeNode[] | null => {
    for (const node of list) {
      if (node.kind !== "folder") continue;
      if (node.path === parent) return [...(node.children ?? [])];
      if (parent.startsWith(`${node.path}/`)) {
        const found = find(node.children ?? []);
        if (found) return found;
      }
    }
    return null;
  };

  return find(nodes) ?? [];
}

/** Every folder above a path, outermost first. `[]` for anything at the root. */
function ancestorsOf(path: string): string[] {
  const parts = path.split("/");
  parts.pop();
  return parts.map((_, index) => parts.slice(0, index + 1).join("/"));
}

/** Top-level folders, which start open so the tree is never a single closed row. */
function rootFolders(nodes: TreeNode[]): string[] {
  return nodes.filter((node) => node.kind === "folder").map((node) => node.path);
}

const noTitle = () => undefined;

/** Keeps folders that contain a match, and files whose name or title matches. */
function filterTree(
  nodes: TreeNode[],
  needle: string,
  titleOf: (path: string) => string | undefined,
): TreeNode[] {
  const result: TreeNode[] = [];

  for (const node of nodes) {
    if (node.kind === "file") {
      if (
        foldForSearch(node.path).includes(needle) ||
        foldForSearch(titleOf(node.path) ?? "").includes(needle)
      ) {
        result.push(node);
      }
      continue;
    }

    const children = filterTree(node.children ?? [], needle, titleOf);
    if (children.length > 0 || foldForSearch(node.name).includes(needle)) {
      result.push({ ...node, children });
    }
  }

  return result;
}
