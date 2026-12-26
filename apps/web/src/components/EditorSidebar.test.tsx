// @vitest-environment jsdom

import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { TreeNode, Workspace } from "@forkleaf/types";
import { EditorSidebar } from "./EditorSidebar";

/**
 * Where a new note goes.
 *
 * "New note" used to always mean "new note at the repository root", whatever
 * you had open. Somebody three folders deep pressed the button and got a file
 * at the top of their repository — which on a connected repo was committed
 * there before they noticed, and then had to be dragged back. The button has
 * to follow the note you are in.
 */

afterEach(cleanup);

const workspace: Workspace = {
  id: "octocat/notes@main:",
  name: "notes",
  repo: { owner: "octocat", repo: "notes", branch: "main", directory: "" },
  isDefault: false,
  isLocal: false,
  createdAt: new Date(0).toISOString(),
  lastOpenedAt: new Date(0).toISOString(),
};

const tree: TreeNode[] = [
  {
    kind: "folder",
    name: "Fieldwork",
    path: "Fieldwork",
    children: [
      {
        kind: "folder",
        name: "Phishing analysis",
        path: "Fieldwork/Soil surveys",
        children: [
          {
            kind: "file",
            name: "introduction.md",
            path: "Fieldwork/Soil surveys/introduction.md",
          },
        ],
      },
    ],
  },
];

function renderSidebar(currentFolder: string, overrides: Record<string, unknown> = {}) {
  const onCreateNote = vi.fn();
  const onCreateFolder = vi.fn();

  const draw = (activePath: string | null = "Fieldwork/Soil surveys/introduction.md") => (
    <EditorSidebar
      collapsed={false}
      onToggle={() => {}}
      workspaces={[workspace]}
      activeWorkspace={workspace}
      onSwitchWorkspace={() => {}}
      onConnectRepo={() => {}}
      onDisconnectRepo={() => {}}
      tree={tree}
      activePath={activePath}
      currentFolder={currentFolder}
      onOpenNote={() => {}}
      sortMode="smart"
      onSortModeChange={() => {}}
      onReorder={() => {}}
      onReorderTo={() => {}}
      onResetOrder={() => {}}
      manualFolders={[]}
      onCreateNote={onCreateNote}
      onDeleteNote={() => {}}
      onRenameNote={() => {}}
      onCreateFolder={onCreateFolder}
      onRenameFolder={() => {}}
      onDeleteFolder={() => {}}
      onMoveNote={() => {}}
      onMoveFolder={() => {}}
      pinnedPaths={[]}
      onTogglePin={() => {}}
      onMovePin={() => {}}
      user={null}
      onSignIn={() => {}}
      onSignOut={() => {}}
      onOpenHelp={() => {}}
      onOpenPalette={() => {}}
      githubAvailable
      {...overrides}
    />
  );

  const view = render(draw());

  return {
    onCreateNote,
    onCreateFolder,
    /** Re-renders with a different note selected, as opening one would. */
    rerender: (activePath: string | null) => view.rerender(draw(activePath)),
  };
}

/**
 * A filter that hides the note you just made.
 *
 * The field narrows the tree by filename, so a note created — or opened from
 * ⌘K, which searches everything — while something was typed in it landed in a
 * tree that refused to draw it, under the words "Nothing matches".
 */
describe("EditorSidebar — the filename filter", () => {
  function filterFor(text: string) {
    const field = screen.getByLabelText("Filter notes by filename") as HTMLInputElement;
    fireEvent.change(field, { target: { value: text } });
    return field;
  }

  it("stands down when the note that gets selected does not match it", () => {
    const { rerender } = renderSidebar("");
    const field = filterFor("zzz");
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();

    rerender("Fieldwork/Soil surveys/second.md");

    expect(field.value).toBe("");
  });

  it("stays put while it is being typed", () => {
    renderSidebar("");
    expect(filterFor("zzz").value).toBe("zzz");
  });

  it("stays put when the selected note matches it anyway", () => {
    const { rerender } = renderSidebar("");
    const field = filterFor("intro");

    rerender("Fieldwork/Soil surveys/introduction.md");

    expect(field.value).toBe("intro");
  });
});

describe("EditorSidebar — where new things go", () => {
  it("creates a note in the folder you are working in", () => {
    const { onCreateNote } = renderSidebar("Fieldwork/Soil surveys");

    fireEvent.click(screen.getByText("New Note"));

    expect(onCreateNote).toHaveBeenCalledWith("Fieldwork/Soil surveys");
  });

  it("creates a folder inside the folder you are working in", () => {
    const { onCreateFolder } = renderSidebar("Fieldwork/Soil surveys");

    fireEvent.click(screen.getByLabelText("More ways to add"));
    fireEvent.click(screen.getByRole("menuitem", { name: "New folder in Soil surveys" }));

    expect(onCreateFolder).toHaveBeenCalledWith("Fieldwork/Soil surveys");
  });

  it("offers a new folder outside the one you are working in", () => {
    const { onCreateFolder } = renderSidebar("Fieldwork/Soil surveys");

    fireEvent.click(screen.getByLabelText("More ways to add"));
    fireEvent.click(screen.getByRole("menuitem", { name: "New folder…" }));

    expect(onCreateFolder).toHaveBeenCalledWith("");
  });

  it("offers one new folder, not two, at the top of the repository", () => {
    renderSidebar("");

    fireEvent.click(screen.getByLabelText("More ways to add"));

    expect(screen.getAllByRole("menuitem", { name: /^New folder/ })).toHaveLength(1);
  });

  it("falls back to the repository root when no note is open", () => {
    const { onCreateNote } = renderSidebar("", { activePath: null });

    fireEvent.click(screen.getByText("New Note"));

    expect(onCreateNote).toHaveBeenCalledWith("");
  });

  it("says where the note will be created, so it is not a surprise", () => {
    renderSidebar("Fieldwork/Soil surveys");

    expect(screen.getByTitle("New note in Fieldwork/Soil surveys (⌘⌥N)")).toBeTruthy();
  });

  it("names every way of bringing a file in, and only the ones that work here", () => {
    const onImportFiles = vi.fn();
    const onOpenPdfFile = vi.fn();
    renderSidebar("", { onImportFiles, onOpenPdfFile });
    const open = () => fireEvent.click(screen.getByLabelText("More ways to add"));

    open();
    expect(screen.queryByRole("menuitem", { name: "Open a Markdown file…" })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Import Markdown files…" }));
    expect(onImportFiles).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menuitem")).toBeNull();

    open();
    fireEvent.click(screen.getByRole("menuitem", { name: "Open a PDF…" }));
    expect(onOpenPdfFile).toHaveBeenCalledOnce();
  });

  it("still offers the repository root explicitly", () => {
    const { onCreateNote } = renderSidebar("Fieldwork/Soil surveys");

    fireEvent.click(screen.getByLabelText("More ways to add"));
    fireEvent.click(screen.getByRole("menuitem", { name: "notes" }));

    expect(onCreateNote).toHaveBeenCalledWith("");
  });
});

describe("EditorSidebar — pinned notes", () => {
  const pinned = ["Fieldwork/Soil surveys/introduction.md"];
  // Nothing selected, so the tree does not open the folders above a selected
  // note and draw a second row carrying the same path as the pinned one.
  const unselected = { activePath: null };

  it("shows a pinned note above the tree", () => {
    renderSidebar("", { pinnedPaths: pinned, ...unselected });

    expect(screen.getByText("Pinned")).toBeTruthy();
    expect(screen.getByTitle(pinned[0]!)).toBeTruthy();
  });

  it("says nothing at all when nothing is pinned", () => {
    renderSidebar("");
    expect(screen.queryByText("Pinned")).toBeNull();
  });

  it("opens the note when the pinned row is clicked", () => {
    const onOpenNote = vi.fn();
    renderSidebar("", { pinnedPaths: pinned, onOpenNote, ...unselected });

    fireEvent.click(screen.getByTitle(pinned[0]!));

    expect(onOpenNote).toHaveBeenCalledWith(pinned[0]);
  });

  it("drops a pin whose note no longer exists, rather than showing a dead row", () => {
    renderSidebar("", { pinnedPaths: ["Fieldwork/deleted.md"] });
    expect(screen.queryByText("Pinned")).toBeNull();
  });

  it("can reorder the list, which is the only thing about it anybody chose", () => {
    const onMovePin = vi.fn();
    const two = [...pinned, "Fieldwork/Soil surveys/second.md"];

    renderSidebar("", {
      pinnedPaths: two,
      onMovePin,
      tree: [
        {
          kind: "folder",
          name: "Fieldwork",
          path: "Fieldwork",
          children: [
            {
              kind: "folder",
              name: "Phishing analysis",
              path: "Fieldwork/Soil surveys",
              children: [
                {
                  kind: "file",
                  name: "introduction.md",
                  path: "Fieldwork/Soil surveys/introduction.md",
                },
                {
                  kind: "file",
                  name: "second.md",
                  path: "Fieldwork/Soil surveys/second.md",
                },
              ],
            },
          ],
        },
      ],
    });

    fireEvent.click(screen.getByLabelText("Move second down"));
    expect(onMovePin).not.toHaveBeenCalled(); // already last, so the button is off

    fireEvent.click(screen.getByLabelText("Move second up"));
    expect(onMovePin).toHaveBeenCalledWith("Fieldwork/Soil surveys/second.md", -1);
  });

  it("can unpin from the row itself", () => {
    const onTogglePin = vi.fn();
    renderSidebar("", { pinnedPaths: pinned, onTogglePin });

    fireEvent.click(screen.getByLabelText("Unpin introduction"));

    expect(onTogglePin).toHaveBeenCalledWith(pinned[0]);
  });
});

/**
 * The account card at the bottom of the sidebar.
 *
 * It was two controls in one card — the avatar and name navigated to the
 * profile, a gear beside them opened a menu whose first item went to the same
 * profile — with nothing to mark where one ended and the other began. It is
 * one button now, and everything it can do is named in the menu.
 */
describe("the account card", () => {
  const user = { login: "praneeth132006", name: "Praneeth", avatarUrl: "https://x/y.png" };

  it("is a single control, whichever part of it you press", () => {
    renderSidebar("", { user });

    // No second control hiding inside the card: the avatar, the name and the
    // gear all belong to the one button.
    const card = screen.getByLabelText("Account");
    expect(card.textContent).toContain("Praneeth");
    expect(card.textContent).toContain("@praneeth132006");
    expect(card.querySelectorAll("a, button")).toHaveLength(0);
  });

  it("offers the profile in the menu rather than under half the card", () => {
    renderSidebar("", { user });

    fireEvent.click(screen.getByLabelText("Account"));

    const link = screen.getByText("Your profile");
    expect(link.getAttribute("href")).toBe("/profile");
  });

  it("closes its menu on Escape", () => {
    renderSidebar("", { user });

    fireEvent.click(screen.getByLabelText("Account"));
    expect(screen.getByText("Sign out")).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("Sign out")).toBeNull();
  });

  it("closes its menu when something else is clicked", () => {
    renderSidebar("", { user });

    fireEvent.click(screen.getByLabelText("Account"));
    expect(screen.getByText("Sign out")).toBeTruthy();

    fireEvent.pointerDown(document.body);
    expect(screen.queryByText("Sign out")).toBeNull();
  });
});

/**
 * Getting a repository back out of the list.
 *
 * The switcher only ever grew. Anything opened once stayed in it forever — a
 * fork tried and abandoned, someone else's repo read for an afternoon — and
 * the only way to be rid of it was to clear the browser's site data.
 */
describe("EditorSidebar — disconnecting a repository", () => {
  const local: Workspace = {
    ...workspace,
    id: "local",
    name: "On this device",
    isLocal: true,
  };

  it("offers to disconnect a connected repository", () => {
    const onDisconnectRepo = vi.fn();
    renderSidebar("", { onDisconnectRepo });

    fireEvent.click(screen.getByText("notes"));
    fireEvent.click(screen.getByLabelText("Disconnect notes"));

    expect(onDisconnectRepo).toHaveBeenCalledWith(workspace);
  });

  it("leaves the on-device workspace alone", () => {
    // There is nothing to disconnect it from, and it is where notes go when
    // there is nowhere else.
    renderSidebar("", {
      workspaces: [workspace, local],
      onDisconnectRepo: () => {},
    });

    fireEvent.click(screen.getByText("notes"));

    expect(screen.queryByLabelText("Disconnect On this device")).toBeNull();
    expect(screen.getByLabelText("Disconnect notes")).toBeTruthy();
  });

  it("closes the menu once a repository has been sent for disconnection", () => {
    renderSidebar("", { onDisconnectRepo: () => {} });

    fireEvent.click(screen.getByText("notes"));
    fireEvent.click(screen.getByLabelText("Disconnect notes"));

    expect(screen.queryByLabelText("Disconnect notes")).toBeNull();
  });
});

/**
 * How the row behaves when the sidebar is narrow.
 *
 * jsdom has no layout, so this cannot assert where anything lands on screen.
 * What it can hold still is that "New Note" and its arrow are one control, and
 * that the label never wraps: this button has been 70px wide before now.
 */
describe("EditorSidebar — the new note row at any width", () => {
  it("keeps the arrow attached to New Note", () => {
    renderSidebar("");

    const create = screen.getByTitle("New note at the top of the repository (⌘⌥N)");
    const picker = screen.getByLabelText("More ways to add");

    expect(picker.parentElement).toBe(create.parentElement);
  });

  it("never breaks the label of the button it is all built around", () => {
    renderSidebar("");

    const create = screen.getByTitle("New note at the top of the repository (⌘⌥N)");
    expect(create.className).toContain("whitespace-nowrap");
  });
});

/**
 * A repository whose file list has not arrived yet.
 *
 * Reloading with a repository connected showed "No notes yet" until GitHub
 * answered, the same words as a repository with nothing in it.
 */
describe("EditorSidebar — while the repository loads", () => {
  it("shows placeholder rows instead of saying there are no notes", () => {
    renderSidebar("", { tree: [], loading: true });

    expect(screen.getByRole("status", { name: "Loading notes" })).toBeTruthy();
    expect(screen.queryByText("No notes yet.")).toBeNull();
  });

  it("says there are no notes once the list has arrived empty", () => {
    renderSidebar("", { tree: [], loading: false });

    expect(screen.getByText("No notes yet.")).toBeTruthy();
  });

  it("keeps showing notes already known while a fresher list loads", () => {
    renderSidebar("", { loading: true });

    expect(screen.queryByRole("status", { name: "Loading notes" })).toBeNull();
    expect(screen.getByText("Fieldwork")).toBeTruthy();
  });
});
