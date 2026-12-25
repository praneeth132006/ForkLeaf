// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ImportDialog, type ImportWatch } from "./ImportDialog";

afterEach(cleanup);

function picked(path: string, content: string, type = "text/markdown"): File {
  const file = new File([content], path.split("/").pop()!, { type });
  Object.defineProperty(file, "webkitRelativePath", { value: path });
  return file;
}

function open(over: Partial<React.ComponentProps<typeof ImportDialog>> = {}) {
  const props = {
    onClose: vi.fn(),
    taken: [] as string[],
    onImport: vi.fn(async () => ({ notes: 2, assets: 0, failed: [] })),
    onOpenNote: vi.fn(),
    ...over,
  };
  render(<ImportDialog {...props} />);
  return props;
}

function choose(files: File[]) {
  fireEvent.change(screen.getByLabelText("Folder to import"), { target: { files } });
}

describe("ImportDialog", () => {
  it("lets a folder be picked, marked as a directory picker", () => {
    open();
    const input = screen.getByLabelText("Folder to import");
    expect(input.hasAttribute("webkitdirectory")).toBe(true);
  });

  it("shows how far it is and can be stopped", async () => {
    let watch: { onProgress: (done: number) => void; signal: AbortSignal } | undefined;
    open({
      initialSource: "obsidian",
      onImport: (_plan, given) => {
        watch = given;
        return new Promise((resolve) => {
          given.signal.addEventListener("abort", () =>
            resolve({ notes: 1, assets: 0, failed: [] }),
          );
        });
      },
    });
    choose([picked("Vault/one.md", "# One"), picked("Vault/two.md", "# Two")]);
    fireEvent.click(await screen.findByRole("button", { name: "Import 2 notes" }));
    await screen.findByText("0 of 2");
    act(() => watch!.onProgress(1));
    expect(screen.getByText("1 of 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(await screen.findByText(/Stopped\. Imported 1 note and 0 files of 2/)).toBeTruthy();
  });

  it("can be paused and goes on where it was", async () => {
    let went = false;
    let begin = () => {};
    const begun = new Promise<void>((resolve) => (begin = resolve));
    const onImport = vi.fn(async (_plan: unknown, watch: ImportWatch) => {
      await begun;
      await watch.ready();
      went = true;
      return { notes: 1, assets: 0, failed: [] };
    });
    open({ onImport });
    choose([picked("n/a.md", "[[Gone]]")]);
    fireEvent.click(await screen.findByRole("button", { name: "Import 1 note" }));
    fireEvent.click(await screen.findByRole("button", { name: "Pause" }));
    begin();
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(went).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/Imported 1 note/)).toBeTruthy();
    expect(screen.getByText(/1 link leads to something/)).toBeTruthy();
  });

  it("shows what an Obsidian vault will bring, then imports it", async () => {
    const props = open({ initialSource: "obsidian" });
    choose([
      picked("Vault/one.md", "# One\n\n![[missing.png]]"),
      picked("Vault/Ideas/two.md", "# Two"),
      picked("Vault/.obsidian/app.json", "{}", "application/json"),
      picked("Vault/song.flac", "x", "audio/flac"),
    ]);
    expect(await screen.findByText(/2 notes and 0 files will be imported into/)).toBeTruthy();
    expect(screen.getByText("1 file left out")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Import 2 notes" }));
    await waitFor(() => expect(props.onImport).toHaveBeenCalled());
    const plan = (
      vi.mocked(props.onImport).mock.calls[0] as unknown as [{ notes: { path: string }[] }]
    )[0];
    expect(plan.notes.map((note) => note.path).sort()).toEqual([
      "Imported/Obsidian/Ideas/two.md",
      "Imported/Obsidian/one.md",
    ]);

    expect(await screen.findByText("Imported 2 notes and 0 files.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open the first note" }));
    expect(props.onOpenNote).toHaveBeenCalledWith("Imported/Obsidian/Ideas/two.md");
  });

  it("switches the destination with the source, and honours an edited one", async () => {
    const props = open();
    fireEvent.click(screen.getByRole("radio", { name: "Notion export" }));
    const destination = screen.getByDisplayValue("Imported/Notion");
    fireEvent.change(destination, { target: { value: "From Notion" } });
    choose([picked("Export/Home 0123456789abcdef0123456789abcdef.md", "# Home")]);
    fireEvent.click(await screen.findByRole("button", { name: "Import 1 note" }));
    await waitFor(() => expect(props.onImport).toHaveBeenCalled());
    const plan = (
      vi.mocked(props.onImport).mock.calls[0] as unknown as [{ notes: { path: string }[] }]
    )[0];
    expect(plan.notes[0]!.path).toBe("From Notion/Home.md");
  });

  it("will not import a folder with no notes in it", async () => {
    open();
    choose([picked("Vault/picture.png", "x", "image/png")]);
    expect(await screen.findByText("There are no notes in that folder to import.")).toBeTruthy();
    expect(
      (screen.getByRole("button", { name: "Import 0 notes" }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("lists what could not be imported", async () => {
    open({
      onImport: vi.fn(async () => ({
        notes: 0,
        assets: 0,
        failed: [{ path: "Imported/Obsidian/one.md", reason: "Storage is full." }],
      })),
    });
    choose([picked("Vault/one.md", "# One")]);
    fireEvent.click(await screen.findByRole("button", { name: "Import 1 note" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("1 item could not be imported");
    expect(alert.textContent).toContain("Storage is full.");
  });

  it("starts on Markdown files, with a picker for files as well as folders", () => {
    open();
    expect(
      (screen.getByRole("radio", { name: "Markdown files" }) as HTMLInputElement).checked,
    ).toBe(true);
    const files = screen.getByLabelText("Files to import");
    expect(files.hasAttribute("webkitdirectory")).toBe(false);
    expect(files.getAttribute("accept")).toContain(".md");
    expect(screen.getByRole("button", { name: "Choose files…" })).toBeTruthy();
  });

  it("imports picked .md files into the chosen folder, as written", async () => {
    const props = open({ folders: ["Projects", "Journal"] });
    fireEvent.change(screen.getByPlaceholderText("Top of the repository"), {
      target: { value: "Projects" },
    });
    fireEvent.change(screen.getByLabelText("Files to import"), {
      target: {
        files: [picked("plan.md", "# Plan\n\n![[kept as is]]"), picked("todo.md", "- [ ] a")],
      },
    });

    expect(await screen.findByText("Projects/plan.md")).toBeTruthy();
    expect(screen.getByText("Projects/todo.md")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Import 2 notes" }));
    await waitFor(() => expect(props.onImport).toHaveBeenCalled());
    const plan = (
      vi.mocked(props.onImport).mock.calls[0] as unknown as [
        { notes: { path: string; content: string }[] },
      ]
    )[0];
    expect(plan.notes[0]).toMatchObject({
      path: "Projects/plan.md",
      content: "# Plan\n\n![[kept as is]]",
    });
  });

  it("re-plans when the folder changes after picking", async () => {
    open();
    fireEvent.change(screen.getByLabelText("Files to import"), {
      target: { files: [picked("plan.md", "# Plan")] },
    });
    expect(await screen.findByText("plan.md")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Top of the repository"), {
      target: { value: "Later" },
    });
    expect(await screen.findByText("Later/plan.md")).toBeTruthy();
  });

  it("says when a name is taken, and gives the note another", async () => {
    open({ taken: ["plan.md"] });
    fireEvent.change(screen.getByLabelText("Files to import"), {
      target: { files: [picked("plan.md", "# Plan")] },
    });
    expect(await screen.findByText("renamed — that name is taken or not allowed")).toBeTruthy();
  });

  it("chooses the repository, and waits for its files before importing", async () => {
    const onChooseRepository = vi.fn();
    open({
      repositories: [
        { id: "a", label: "notes", detail: "ada/notes · main" },
        { id: "b", label: "work", detail: "ada/work · main" },
      ],
      repository: "a",
      onChooseRepository,
      ready: false,
    });
    fireEvent.change(screen.getByDisplayValue("notes — ada/notes · main"), {
      target: { value: "b" },
    });
    expect(onChooseRepository).toHaveBeenCalledWith("b");

    fireEvent.change(screen.getByLabelText("Files to import"), {
      target: { files: [picked("plan.md", "# Plan")] },
    });
    const button = (await screen.findByRole("button", {
      name: "Import 1 note",
    })) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("nothing is overwritten");
  });

  it("keeps the plan it imported, even as the imported notes join the repository", async () => {
    const onOpenNote = vi.fn();
    const onImport = vi.fn(async () => ({ notes: 1, assets: 0, failed: [] }));
    const props = { onClose: vi.fn(), onImport, onOpenNote };
    const { rerender } = render(<ImportDialog {...props} taken={[]} />);

    fireEvent.change(screen.getByLabelText("Files to import"), {
      target: { files: [picked("plan.md", "# Plan")] },
    });
    fireEvent.click(await screen.findByRole("button", { name: "Import 1 note" }));
    await screen.findByText("Imported 1 note and 0 files.");

    // The editor's file list now has the imported note in it.
    rerender(<ImportDialog {...props} taken={["plan.md"]} />);
    await new Promise((resolve) => setTimeout(resolve, 20));

    fireEvent.click(screen.getByRole("button", { name: "Open the first note" }));
    expect(onOpenNote).toHaveBeenCalledWith("plan.md");
  });
});
