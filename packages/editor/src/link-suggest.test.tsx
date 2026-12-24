// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CompletionContext } from "@codemirror/autocomplete";
import { EditorState } from "@codemirror/state";
import type { Editor } from "@tiptap/core";
import { linkCompletionSource } from "./codemirror/link-complete";
import { readLinkQuery, suggestLinks } from "./link-suggest";
import type { LinkBridge } from "./links";
import { WysiwygEditor } from "./WysiwygEditor";

afterEach(cleanup);

const target = (title: string, path: string, aliases: string[] = []) => ({
  title,
  path,
  aliases,
  insert: () => title,
});

const bridge: LinkBridge = {
  resolve: () => null,
  open: () => {},
  notes: () => [
    target("Budget", "budget.md"),
    target("Café plans", "cafe.md", ["Coffee"]),
    target("My budget", "mine.md"),
  ],
  headings: (name) => (name === "Budget" ? ["Costs", "Risks [open]"] : []),
  tags: () => ["idea", "work/meeting"],
};

describe("readLinkQuery", () => {
  it.each([
    ["see [[Bud", { kind: "note", query: "Bud", from: 6 }],
    ["[[", { kind: "note", query: "", from: 2 }],
    ["[[Budget#Co", { kind: "heading", query: "Co", from: 9, target: "Budget" }],
    ["a #wo", { kind: "tag", query: "wo", from: 3 }],
  ])("%s", (text, expected) => expect(readLinkQuery(text)).toEqual(expected));

  it.each(["# ", "#", "a#b", "[[done]] ", "[[a|label", "https://x.y/#frag"])(
    "leaves %s alone",
    (text) => expect(readLinkQuery(text)).toBeNull(),
  );
});

describe("suggestLinks", () => {
  const labels = (text: string) =>
    suggestLinks(readLinkQuery(text)!, bridge).map((item) => item.label);

  it("puts names that start with the text first, and ignores accents", () => {
    expect(labels("[[budget")).toEqual(["Budget", "My budget"]);
    expect(labels("[[cafe")).toEqual(["Café plans"]);
  });

  it("finds a note by its alias, a heading and a tag", () => {
    expect(labels("[[coff")).toEqual(["Café plans"]);
    expect(labels("[[Budget#ri")).toEqual(["Risks [open]"]);
    expect(labels("#meet")).toEqual(["#work/meeting"]);
  });
});

describe("in Source view", () => {
  it("offers notes, and nothing without a match", () => {
    const at = (doc: string) => {
      const state = EditorState.create({ doc });
      return linkCompletionSource(() => bridge)(new CompletionContext(state, doc.length, false));
    };
    expect(at("see [[bud")?.options.map((option) => option.label)).toEqual(["Budget", "My budget"]);
    expect(at("see [[bud")?.from).toBe(6);
    expect(at("see [[zzz")).toBeNull();
  });
});

describe("in Rich view", () => {
  it("writes the whole link when a note is chosen", async () => {
    let editor: Editor | null = null;
    let saved = "";
    render(
      <WysiwygEditor
        value="Hello"
        onChange={(value) => (saved = value)}
        links={bridge}
        onReady={(ready) => (editor = ready)}
      />,
    );
    await waitFor(() => expect(editor).not.toBeNull());
    act(() => {
      editor!.commands.insertContentAt(editor!.state.doc.content.size - 1, " [[bud");
    });
    await screen.findByRole("option", { name: /^Budget/ });
    act(() => void fireEvent.keyDown(document, { key: "Enter" }));
    await waitFor(() => expect(saved.trim()).toBe("Hello [[Budget]]"));
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});
