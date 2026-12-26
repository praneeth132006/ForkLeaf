// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Workspace } from "@forkleaf/types";
import { entryFromPath } from "@/lib/library";
import type { LibraryWorkspace } from "@/hooks/useLibrary";
import { LibraryRail } from "./LibraryRail";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const notebook = (name: string, paths: string[], isLocal = false): LibraryWorkspace => {
  const workspace: Workspace = {
    id: name,
    name,
    repo: { owner: "maya", repo: name, branch: "main", directory: "" },
    isDefault: false,
    isLocal,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastOpenedAt: "2026-01-01T00:00:00.000Z",
  };
  return {
    workspace,
    entries: paths.map((path) => entryFromPath(workspace, path)),
    pending: 0,
    error: null,
  };
};

const field = notebook("field", ["Walks/one.md", "Trials/Mill/a.md", "Trials/Station/b.md"]);
const local = notebook("On this device", [], true);

describe("LibraryRail", () => {
  let host: HTMLDivElement;
  let root: Root;
  const onFolder = vi.fn();
  const onDisconnect = vi.fn();

  const draw = (folder: string | null) =>
    act(() =>
      root.render(
        <LibraryRail
          workspaces={[field, local]}
          active={field}
          folder={folder}
          onWorkspace={() => {}}
          onFolder={onFolder}
          onDisconnect={onDisconnect}
          onConnect={() => {}}
          connecting={false}
          tags={[]}
          tag={null}
          onTag={() => {}}
          showAllTags={false}
          onToggleTags={() => {}}
        />,
      ),
    );
  const folders = () =>
    [...host.querySelectorAll<HTMLButtonElement>(".fl-twigs button")].map((button) => button.title);

  beforeEach(() => {
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
    vi.clearAllMocks();
  });

  it("shows the folders at the top, and what is inside only the one you are in", () => {
    draw(null);
    expect(folders()).toEqual(["Trials", "Walks"]);

    draw("Trials");
    expect(folders()).toEqual(["Trials", "Trials/Mill", "Trials/Station", "Walks"]);
  });

  it("marks the way to the open folder, and the folder itself", () => {
    draw("Trials/Mill");
    expect(host.querySelectorAll("li[data-along]")).toHaveLength(2);
    const here = host.querySelectorAll<HTMLButtonElement>('[aria-current="page"]');
    expect([...here].map((button) => button.title)).toEqual(["Trials/Mill"]);
  });

  it("opens a folder by its whole path", () => {
    draw("Trials");
    act(() => host.querySelector<HTMLButtonElement>('[title="Trials/Station"]')!.click());
    expect(onFolder).toHaveBeenCalledWith("Trials/Station");
  });

  it("offers to disconnect a repository, and never the notes on this device", () => {
    draw(null);
    const buttons = host.querySelectorAll<HTMLButtonElement>('[aria-label^="Disconnect"]');
    expect(buttons).toHaveLength(1);
    act(() => buttons[0]!.click());
    expect(onDisconnect).toHaveBeenCalledWith(field);
  });
});
