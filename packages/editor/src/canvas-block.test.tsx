// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/core";
import { WysiwygEditor, markdownOf } from "./WysiwygEditor";

afterEach(cleanup);

async function mount(markdown: string, editable = true): Promise<Editor> {
  let editor: Editor | null = null;
  render(
    <WysiwygEditor
      value={markdown}
      onChange={vi.fn()}
      editable={editable}
      onReady={(instance) => (editor = instance)}
      canvas={{
        loadNotes: async () => [{ path: "Plan.md", title: "Plan", excerpt: "Ship it" }],
        openNote: vi.fn(),
      }}
    />,
  );
  await waitFor(() => expect(editor).not.toBeNull(), { timeout: 4000 });
  return editor!;
}

const BOARD = [
  "```canvas",
  "{",
  '\t"nodes": [',
  "\t\t{",
  '\t\t\t"id": "a",',
  '\t\t\t"type": "text",',
  '\t\t\t"text": "First idea",',
  '\t\t\t"x": 0,',
  '\t\t\t"y": 0,',
  '\t\t\t"width": 200,',
  '\t\t\t"height": 100',
  "\t\t}",
  "\t],",
  '\t"edges": []',
  "}",
  "```",
].join("\n");

describe("a canvas in the note", () => {
  it("draws a ```canvas block as a board, in place", async () => {
    const editor = await mount(`# Plan\n\n${BOARD}\n\nAfter the board.`);
    const names: string[] = [];
    editor.state.doc.forEach((node) => names.push(node.type.name));
    expect(names).toEqual(["heading", "canvasBlock", "paragraph"]);
    expect(await screen.findByText("First idea")).toBeTruthy();
  });

  it("writes the block back unchanged", async () => {
    const editor = await mount(`Before\n\n${BOARD}\n\nAfter`);
    expect(markdownOf(editor).trim()).toBe(`Before\n\n${BOARD}\n\nAfter`);
  });

  it("inserts an empty board that is saved into the note", async () => {
    const editor = await mount("Notes");
    act(() => {
      editor.chain().focus("end").insertCanvas().run();
    });
    expect(await screen.findByText(/Double-click anywhere to add a card/)).toBeTruthy();
    expect(markdownOf(editor)).toContain('```canvas\n{\n\t"nodes": [],\n\t"edges": []\n}\n```');
  });

  it("keeps a card added on the board in the note's markdown", async () => {
    const editor = await mount(BOARD);
    await screen.findByText("First idea");
    fireEvent.click(screen.getByRole("button", { name: "Add card" }));
    fireEvent.change(await screen.findByLabelText("Card text"), {
      target: { value: "Second idea" },
    });
    await waitFor(() => expect(markdownOf(editor)).toContain('"text": "Second idea"'), {
      timeout: 2000,
    });
  });

  it("offers the notebook's notes to place", async () => {
    await mount(BOARD);
    expect(await screen.findByLabelText("Add a note")).toBeTruthy();
  });

  it("deletes a card with Delete without deleting the board from the note", async () => {
    const editor = await mount(`${BOARD}\n\nAfter`);
    const card = (await screen.findByText("First idea")).closest("[data-node-id]")!;
    fireEvent.pointerDown(card);
    fireEvent.keyDown(card, { key: "Delete" });
    await waitFor(() => expect(markdownOf(editor)).toContain('"nodes": []'), { timeout: 2000 });
    expect(markdownOf(editor)).toContain("After");
  });

  it("uses a longer fence when a card holds backticks", async () => {
    const editor = await mount("x");
    act(() => {
      editor
        .chain()
        .focus("end")
        .insertCanvas({
          nodes: [{ id: "a", type: "text", text: "```js", x: 0, y: 0, width: 10, height: 10 }],
          edges: [],
        })
        .run();
    });
    const markdown = markdownOf(editor);
    expect(markdown).toContain("````canvas");
    expect(markdownOf(await mount(markdown)).trim()).toBe(markdown.trim());
  });

  it("shows what is wrong with a block that is not a canvas, and keeps it", async () => {
    const editor = await mount("```canvas\nnot json\n```");
    expect(await screen.findByText(/not valid JSON Canvas/)).toBeTruthy();
    expect(markdownOf(editor).trim()).toBe("```canvas\nnot json\n```");
  });

  it("has no tools on a locked note", async () => {
    await mount(BOARD, false);
    await screen.findByText("First idea");
    expect(screen.queryByRole("button", { name: "Add card" })).toBeNull();
  });

  it("opens in the full window and back with the same board, selection and undo", async () => {
    const editor = await mount(BOARD);
    const card = (await screen.findByText("First idea")).closest("[data-node-id]")!;
    fireEvent.pointerDown(card);
    fireEvent.pointerUp(card);
    fireEvent.click(screen.getByRole("button", { name: "Full window" }));
    const dialog = await screen.findByRole("dialog", { name: "Canvas" });
    expect(dialog.contains(card)).toBe(true);
    expect(card.hasAttribute("data-selected")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.queryByText("First idea")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to the note" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(await screen.findByText("First idea")).toBeTruthy();
    await waitFor(() => expect(markdownOf(editor)).toContain("First idea"));
  });

  it("reads and edits an argument as a list", async () => {
    const node = (id: string, text: string, y: number) => ({
      id,
      type: "text",
      text,
      x: 0,
      y,
      width: 300,
      height: 90,
    });
    const editor = await mount(
      `\`\`\`canvas\n${JSON.stringify({
        nodes: [
          node("c", "Claim\n\nTests save time", 0),
          node("r", "Reason\n\nBugs surface early\n\n(No evidence yet)", 200),
        ],
        edges: [{ id: "x", fromNode: "r", toNode: "c" }],
      })}\n\`\`\``,
    );
    fireEvent.click(await screen.findByRole("button", { name: "List" }));
    expect(screen.getByText("Bugs surface early")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "+ Add evidence" })[0]!);
    const area = screen.getByLabelText("Add evidence");
    fireEvent.change(area, { target: { value: "The 2024 log" } });
    fireEvent.keyDown(area, { key: "Enter" });
    expect(await screen.findByText("The 2024 log")).toBeTruthy();
    expect(screen.queryByText("No evidence yet")).toBeNull();
    await waitFor(() => expect(markdownOf(editor)).toContain("Evidence\\n\\nThe 2024 log"), {
      timeout: 2000,
    });
  });

  it("drops an edit on Escape", async () => {
    const editor = await mount(
      `\`\`\`canvas\n${JSON.stringify({
        nodes: [
          {
            id: "c",
            type: "text",
            text: "Claim\n\nTests save time",
            x: 0,
            y: 0,
            width: 300,
            height: 90,
          },
          {
            id: "r",
            type: "text",
            text: "Reason\n\nBugs surface",
            x: 0,
            y: 200,
            width: 300,
            height: 90,
          },
        ],
        edges: [{ id: "x", fromNode: "r", toNode: "c" }],
      })}\n\`\`\``,
    );
    fireEvent.click(await screen.findByRole("button", { name: "List" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit: Bugs surface" }));
    const area = screen.getByDisplayValue("Bugs surface");
    fireEvent.change(area, { target: { value: "Ruined" } });
    fireEvent.keyDown(area, { key: "Escape" });
    fireEvent.blur(area);
    expect(await screen.findByText("Bugs surface")).toBeTruthy();
    expect(markdownOf(editor)).not.toContain("Ruined");
  });

  it("writes a change into the note at once, not after a pause", async () => {
    const editor = await mount(BOARD);
    fireEvent.click(await screen.findByRole("button", { name: "Add card" }));
    const before = markdownOf(editor);
    fireEvent.change(await screen.findByLabelText("Card text"), { target: { value: "Kept" } });
    await act(async () => {});
    expect(before).not.toContain("Kept");
    expect(markdownOf(editor)).toContain("Kept");
  });

  it("shows where a card is in the note, and what the map leaves out", async () => {
    const node = (id: string, text: string, y: number) => ({
      ...{ id, type: "text", text, x: 0, y },
      ...{ width: 300, height: 90 },
    });
    const board = JSON.stringify({
      nodes: [
        node("c", "Claim\n\nTests save time", 0),
        node("r", "Reason\n\nBugs surface early.", 200),
        node("s", "Reason\n\nWords long since rewritten.", 400),
      ],
      edges: [
        { id: "x", fromNode: "r", toNode: "c" },
        { id: "y", fromNode: "s", toNode: "c" },
      ],
    });
    const editor = await mount(
      `# Tests save time\n\nBugs surface early. Reviews get shorter as well.\n\n\`\`\`canvas\n${board}\n\`\`\``,
    );
    expect(await screen.findByText(/1 card is not in the note.s words/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "See which" }));
    expect(screen.getAllByText(/Not in the note.s words/)).toHaveLength(1);
    expect(screen.getByText("Reviews get shorter as well.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Show in the note: Bugs surface early." }));
    await waitFor(() => {
      const { from, to } = editor.state.selection;
      expect(editor.state.doc.textBetween(from, to)).toContain("Bugs surface early.");
    });
  });
});

describe("any board as a list", () => {
  it("reads cards by group, with where their lines lead", async () => {
    const node = (id: string, type: string, extra: object) => ({
      id,
      type,
      x: 0,
      y: 0,
      width: 100,
      height: 50,
      ...extra,
    });
    const board = {
      nodes: [
        node("b", "text", { text: "Second", y: 400 }),
        node("a", "text", { text: "First", x: 10, y: 10 }),
        node("g", "group", { label: "Ideas", width: 300, height: 200 }),
      ],
      edges: [{ id: "e", fromNode: "a", toNode: "b" }],
    };
    await mount(`\`\`\`canvas\n${JSON.stringify(board)}\n\`\`\``);
    fireEvent.click(await screen.findByRole("button", { name: "List" }));
    expect(screen.getByRole("region", { name: "Ideas" }).textContent).toBe(
      "IdeasFirstLeads to Second",
    );
    expect(screen.queryByTestId("canvas-viewport")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Map" }));
    expect(screen.getByTestId("canvas-viewport")).toBeTruthy();
  });
});
