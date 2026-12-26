// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import type { TreeNode } from "@forkleaf/types";
import { FileTree } from "./FileTree";

afterEach(cleanup);

const tree: TreeNode[] = [
  {
    kind: "folder",
    name: "Fieldwork",
    path: "Fieldwork",
    children: [{ kind: "file", name: "notes", path: "Fieldwork/notes.md" }],
  },
  {
    kind: "folder",
    name: "OSINT",
    path: "OSINT",
    children: [
      { kind: "file", name: "osint", path: "OSINT/osint.md" },
      {
        kind: "folder",
        name: "Sources",
        path: "OSINT/Sources",
        children: [{ kind: "file", name: "feeds", path: "OSINT/Sources/feeds.md" }],
      },
    ],
  },
];

/** The row `label` sits on — the element carrying the drag handlers. */
function row(label: string): HTMLElement {
  const button = screen.getByText(label).closest("button");
  const element = button?.parentElement;
  if (!element) throw new Error(`no row for ${label}`);
  return element;
}

/**
 * One drag, start to finish.
 *
 * `dataTransfer` is a stub because jsdom does not implement it, and because
 * the component deliberately does not read the payload back during `dragover`
 * — the browser forbids it — so what it does has to be driven by the state the
 * drag start recorded.
 */
function dragOnto(from: string, to: string) {
  const dataTransfer = { setData: vi.fn(), getData: () => from, effectAllowed: "", dropEffect: "" };
  fireEvent.dragStart(row(from), { dataTransfer });
  fireEvent.dragOver(row(to), { dataTransfer });
  fireEvent.drop(row(to), { dataTransfer });
}

function draw(props: Partial<React.ComponentProps<typeof FileTree>> = {}) {
  return render(
    <FileTree
      nodes={tree}
      activePath={null}
      onOpen={vi.fn()}
      onDelete={vi.fn()}
      onRename={vi.fn()}
      onCreateIn={vi.fn()}
      onCreateFolder={vi.fn()}
      onRenameFolder={vi.fn()}
      onDeleteFolder={vi.fn()}
      filter=""
      {...props}
    />,
  );
}

/**
 * A sidebar that forgets is one you have to re-navigate on every visit.
 */
describe("which folders are open", () => {
  it("opens the ones the reader had open, and nothing else", () => {
    draw({ openFolders: ["OSINT"] });

    expect(screen.getByText("osint")).toBeTruthy();
    expect(screen.queryByText("notes")).toBeNull();
  });

  it("opens the top level on a first visit, when nothing is remembered", () => {
    draw();

    expect(screen.getByText("osint")).toBeTruthy();
    expect(screen.getByText("notes")).toBeTruthy();
  });

  it("honours an empty record as deliberately closed", () => {
    draw({ openFolders: [] });

    expect(screen.queryByText("osint")).toBeNull();
    expect(screen.queryByText("notes")).toBeNull();
  });

  it("reports what is open, in the order it was opened", () => {
    const onOpenFoldersChange = vi.fn();
    draw({ openFolders: [], onOpenFoldersChange });

    fireEvent.click(screen.getByText("OSINT"));
    fireEvent.click(screen.getByText("Fieldwork"));

    expect(onOpenFoldersChange).toHaveBeenLastCalledWith(["OSINT", "Fieldwork"]);
  });
});

/**
 * Finding a note you just made.
 *
 * A note created into a shut folder was selected, opened in the editor, and
 * nowhere to be seen in the sidebar — so people went looking through GitHub
 * for a file the app had just told them it created.
 */
describe("showing where the selected note lives", () => {
  it("opens every folder above it", () => {
    draw({ openFolders: [], activePath: "OSINT/Sources/feeds.md" });

    expect(screen.getByText("feeds")).toBeTruthy();
  });

  it("does not record them as folders the reader chose to open", () => {
    const onOpenFoldersChange = vi.fn();
    draw({ openFolders: [], activePath: "OSINT/Sources/feeds.md", onOpenFoldersChange });

    expect(onOpenFoldersChange).not.toHaveBeenCalled();
  });

  it("lets a revealed folder be closed again, and leaves it closed", () => {
    draw({ openFolders: [], activePath: "OSINT/Sources/feeds.md" });

    fireEvent.click(screen.getByText("Sources"));

    expect(screen.queryByText("feeds")).toBeNull();
  });

  it("opens them when the selection moves, not only on arrival", () => {
    const { rerender } = draw({ openFolders: [], activePath: null });
    expect(screen.queryByText("notes")).toBeNull();

    rerender(
      <FileTree
        nodes={tree}
        activePath="Fieldwork/notes.md"
        onOpen={vi.fn()}
        onDelete={vi.fn()}
        onRename={vi.fn()}
        onCreateIn={vi.fn()}
        onCreateFolder={vi.fn()}
        onRenameFolder={vi.fn()}
        onDeleteFolder={vi.fn()}
        openFolders={[]}
        filter=""
      />,
    );

    expect(screen.getByText("notes")).toBeTruthy();
  });

  it("leaves a closed tree closed for a note at the top level", () => {
    const onOpenFoldersChange = vi.fn();
    draw({
      nodes: [...tree, { kind: "file", name: "readme", path: "readme.md" }],
      openFolders: [],
      activePath: "readme.md",
      onOpenFoldersChange,
    });

    expect(screen.queryByText("osint")).toBeNull();
    expect(onOpenFoldersChange).not.toHaveBeenCalled();
  });
});

/**
 * Dragging things around the tree.
 *
 * Notes could always be dragged into a folder. Folders could not, so the one
 * reorganisation anybody actually wants — "this whole subject belongs under
 * that one" — meant creating the destination by hand and moving the notes one
 * at a time.
 */
describe("rearranging by hand", () => {
  /** Right-clicks a row and returns the labels its menu offers. */
  function menuFor(label: string): string[] {
    fireEvent.contextMenu(screen.getByText(label), { clientX: 0, clientY: 0 });
    return screen.getAllByRole("menuitem").map((item) => item.textContent ?? "");
  }

  it("offers to move a row down, and reports the siblings it is moving among", () => {
    const onReorder = vi.fn();
    draw({ openFolders: ["OSINT"], onReorder });

    expect(menuFor("Fieldwork")).toContain("Move down");
    fireEvent.click(screen.getByText("Move down"));

    const [siblings, path, direction] = onReorder.mock.calls[0]!;
    expect(siblings.map((node: TreeNode) => node.path)).toEqual(["Fieldwork", "OSINT"]);
    expect([path, direction]).toEqual(["Fieldwork", 1]);
  });

  it("does not offer to move the first row up or the last row down", () => {
    draw({ openFolders: [], onReorder: vi.fn() });

    expect(menuFor("Fieldwork")).not.toContain("Move up");
    cleanup();

    draw({ openFolders: [], onReorder: vi.fn() });
    expect(menuFor("OSINT")).not.toContain("Move down");
  });

  it("moves notes as readily as folders", () => {
    const onReorder = vi.fn();
    draw({ openFolders: ["OSINT"], onReorder });

    expect(menuFor("osint")).toContain("Move down");
  });

  it("says nothing about order for an only child", () => {
    const onReorder = vi.fn();
    draw({ openFolders: ["Fieldwork"], onReorder });

    expect(menuFor("notes")).not.toContain("Move up");
    expect(menuFor("notes")).not.toContain("Move down");
  });

  it("stays quiet while a filter is narrowing the tree, which reorders nothing", () => {
    draw({ filter: "o", onReorder: vi.fn() });

    expect(menuFor("OSINT")).not.toContain("Move down");
  });

  it("offers to reset a folder that was arranged, and only that one", () => {
    const onResetOrder = vi.fn();
    draw({ openFolders: ["OSINT"], onReorder: vi.fn(), onResetOrder, manualFolders: ["OSINT"] });

    expect(menuFor("Fieldwork")).not.toContain("Reset order");
    cleanup();

    draw({ openFolders: ["OSINT"], onReorder: vi.fn(), onResetOrder, manualFolders: ["OSINT"] });
    expect(menuFor("osint")).toContain("Reset order in OSINT");

    fireEvent.click(screen.getByText("Reset order in OSINT"));
    expect(onResetOrder).toHaveBeenCalledWith("OSINT");
  });
});

describe("rearranging by drag", () => {
  it("moves a note into a folder", () => {
    const onMoveNote = vi.fn();
    draw({ openFolders: ["Fieldwork", "OSINT"], onMoveNote });

    dragOnto("notes", "OSINT");

    expect(onMoveNote).toHaveBeenCalledWith("Fieldwork/notes.md", "OSINT");
  });

  it("moves a folder into another folder", () => {
    const onMoveFolder = vi.fn();
    draw({ openFolders: ["Fieldwork", "OSINT"], onMoveFolder });

    dragOnto("Fieldwork", "OSINT");

    expect(onMoveFolder).toHaveBeenCalledWith("Fieldwork", "OSINT");
  });

  it("refuses to drop a folder inside itself", () => {
    const onMoveFolder = vi.fn();
    draw({ openFolders: ["Fieldwork", "OSINT"], onMoveFolder });

    dragOnto("OSINT", "OSINT");

    expect(onMoveFolder).not.toHaveBeenCalled();
  });

  it("refuses to drop a folder into its own descendant", () => {
    // The move that loses notes: renaming `OSINT` to `OSINT/Sources/OSINT`
    // walks the folder into a path underneath itself.
    const onMoveFolder = vi.fn();
    draw({ openFolders: ["Fieldwork", "OSINT"], onMoveFolder });

    dragOnto("OSINT", "Sources");

    expect(onMoveFolder).not.toHaveBeenCalled();
  });

  it("does nothing when the destination is where it already is", () => {
    const onMoveNote = vi.fn();
    draw({ openFolders: ["Fieldwork", "OSINT"], onMoveNote });

    dragOnto("notes", "Fieldwork");

    expect(onMoveNote).not.toHaveBeenCalled();
  });
});

/**
 * Publishing a folder is offered only where there is somewhere to publish to.
 * A local notebook has no repository behind it, and a menu item that always
 * fails is worse than one that is not there.
 */
describe("publishing a folder as a book", () => {
  /**
   * The context handler sits on the row's own button, not on the wrapper that
   * `row` returns — that one carries the drag handlers.
   */
  const openMenu = (label: string) => {
    const button = screen.getByText(label).closest("button");
    if (!button) throw new Error(`no button for ${label}`);
    fireEvent.contextMenu(button);
  };

  it("offers it on a folder when the notebook has a repository", () => {
    draw({ onPublishFolder: vi.fn() });
    openMenu("Fieldwork");

    expect(screen.getByText("Publish as book…")).toBeTruthy();
  });

  it("names the folder the menu was opened on", () => {
    const onPublishFolder = vi.fn();
    draw({ onPublishFolder });

    openMenu("OSINT");
    fireEvent.click(screen.getByText("Publish as book…"));

    expect(onPublishFolder).toHaveBeenCalledWith("OSINT");
  });

  it("does not offer it at all without somewhere to publish to", () => {
    draw();
    openMenu("Fieldwork");

    expect(screen.queryByText("Publish as book…")).toBeNull();
    // The rest of the folder menu is untouched.
    expect(screen.getByText("Rename folder…")).toBeTruthy();
  });

  it("is a folder's menu item, not a note's", () => {
    draw({ onPublishFolder: vi.fn() });
    openMenu("osint");

    // The note's own menu did open — this is not a menu that failed to appear.
    expect(screen.getByText("Rename…")).toBeTruthy();

    expect(screen.queryByText("Publish as book…")).toBeNull();
  });
});

describe("FileTree — from the keyboard", () => {
  const button = (label: string) => screen.getByText(label).closest("button")!;
  const press = (key: string, init = {}) =>
    fireEvent.keyDown(document.activeElement!, { key, ...init });

  it("is one stop for Tab, and the arrows move inside it", () => {
    draw({ openFolders: ["OSINT"] });
    const stops = () =>
      [...document.querySelectorAll<HTMLElement>("[data-tree-row]")].filter(
        (row) => row.tabIndex === 0,
      );
    expect(stops().map((row) => row.dataset.treeRow)).toEqual(["Fieldwork"]);
    button("Fieldwork").focus();
    press("ArrowDown");
    expect(document.activeElement).toBe(button("OSINT"));
    press("ArrowRight");
    expect(document.activeElement).toBe(button("osint"));
    press("ArrowLeft");
    expect(document.activeElement).toBe(button("OSINT"));
    press("ArrowLeft");
    expect(screen.queryByText("osint")).toBeNull();
    press("Home");
    expect(document.activeElement).toBe(button("Fieldwork"));
    expect(stops()).toHaveLength(1);
  });

  it("opens the menu, moves in it, and comes back", () => {
    const onMoveTo = vi.fn();
    draw({ onMoveTo, openFolders: ["Fieldwork"] });
    button("notes").focus();
    press("F10", { shiftKey: true });
    expect(document.activeElement?.textContent).toBe("Open");
    press("ArrowUp");
    expect(document.activeElement?.textContent).toBe("Delete note");
    press("m");
    expect(document.activeElement?.textContent).toBe("Move to folder…");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.activeElement).toBe(button("notes"));

    fireEvent.click(screen.getByRole("button", { name: "Actions for notes" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Move to folder…" }));
    expect(onMoveTo).toHaveBeenCalledWith("Fieldwork/notes.md", "file");
  });

  it("opens a row's actions on a swipe to the left, and not on a scroll", () => {
    draw({ openFolders: ["Fieldwork"] });
    const swipe = (x: number, y: number) => {
      fireEvent.touchStart(button("notes"), { touches: [{ clientX: 200, clientY: 50 }] });
      fireEvent.touchEnd(button("notes"), { changedTouches: [{ clientX: x, clientY: y }] });
    };
    swipe(170, 140);
    swipe(290, 50);
    expect(screen.queryByRole("menu")).toBeNull();
    swipe(110, 58);
    expect(screen.getByRole("menuitem", { name: "Delete note" })).toBeTruthy();
  });

  it("renames and deletes with the usual keys", () => {
    const props = { onRename: vi.fn(), onDeleteFolder: vi.fn() };
    draw({ ...props, openFolders: ["Fieldwork"] });
    button("notes").focus();
    press("F2");
    expect(props.onRename).toHaveBeenCalledWith("Fieldwork/notes.md");
    button("OSINT").focus();
    press("Delete");
    expect(props.onDeleteFolder).toHaveBeenCalledWith("OSINT");
  });
});

describe("the branches beside the tree", () => {
  const open = ["Fieldwork", "OSINT", "OSINT/Sources"];
  const lit = (label: string) => row(label).querySelector("[data-lit]") !== null;
  const lines = (label: string) => row(label).querySelector("svg[data-branches]");

  it("carries a folder's line on past everything but the last thing in it", () => {
    draw({ openFolders: open });
    expect(lines("osint")?.getAttribute("data-branches")).toBe("1");
    expect(lines("Sources")?.getAttribute("data-branches")).toBe("0");
    expect(lines("feeds")?.getAttribute("data-branches")).toBe("00");
  });

  it("lights the way from the root to the open note, and nothing else", () => {
    draw({ openFolders: open, activePath: "OSINT/Sources/feeds.md" });
    // `osint` is only passed by: the lit line runs down beside it.
    for (const label of ["OSINT", "osint", "Sources", "feeds"]) expect(lit(label)).toBe(true);
    for (const label of ["Fieldwork", "notes"]) expect(lit(label)).toBe(false);
  });

  it("keeps an empty folder's line in its own row, not at the top of the tree", () => {
    draw({
      nodes: [{ kind: "folder", name: "Blogs", path: "Blogs", children: [] }],
      openFolders: ["Blogs"],
    });
    const empty = screen.getByText("Empty").closest("li")!;
    expect(empty.querySelector("svg[data-branches]")).not.toBeNull();
    expect(empty.style.position).toBe("relative");
  });

  it("marks a note in no folder with a dot and no line", () => {
    draw({ nodes: [{ kind: "file", name: "loose.md", path: "loose.md" }], openFolders: [] });
    expect(lines("loose")?.querySelectorAll("circle")).toHaveLength(1);
    expect(lines("loose")?.querySelector("path")?.getAttribute("d")).toBe("");
  });
});
