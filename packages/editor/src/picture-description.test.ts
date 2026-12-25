// @vitest-environment jsdom
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, expect, it } from "vitest";
import { ResolvedImage } from "./extensions/ResolvedImage";

let editor: Editor;
afterEach(() => {
  editor.destroy();
  document.body.innerHTML = "";
});

const open = (alt: string, editable = true) => {
  const element = document.body.appendChild(document.createElement("div"));
  editor = new Editor({
    element,
    editable,
    extensions: [StarterKit, ResolvedImage],
    content: {
      type: "doc",
      content: [
        { type: "image", attrs: { src: "a.png", alt } },
        { type: "paragraph", content: [{ type: "text", text: "after" }] },
      ],
    },
  });
  editor.commands.setNodeSelection(0);
  return document.querySelector<HTMLInputElement>(".fl-picture-description");
};
const alt = () => editor.state.doc.firstChild!.attrs.alt;
const settle = () => new Promise((resolve) => setTimeout(resolve));

it("saves what is typed, keeps the width, and goes when the picture is left", async () => {
  const field = open("|300")!;
  expect(field.value).toBe("");
  field.value = "A red kite";
  field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  expect(alt()).toBe("A red kite|300");
  editor.commands.setTextSelection(4);
  await settle();
  expect(document.querySelector(".fl-picture-description")).toBeNull();
});

it("saves a description left half-finished by clicking away", async () => {
  open("Old")!.value = "New words";
  editor.commands.setTextSelection(4);
  await settle();
  expect(alt()).toBe("New words");
  editor.commands.undo();
  expect(alt()).toBe("Old");
});

it("is not offered on a note that cannot be edited", () => {
  expect(open("Old", false)).toBeNull();
});
