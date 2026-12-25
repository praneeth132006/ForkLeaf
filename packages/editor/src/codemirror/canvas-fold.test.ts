import { EditorState } from "@codemirror/state";
import { expect, it } from "vitest";
import { canvasBlocks } from "./canvas-fold";

it("finds the boards to fold, and nothing else", () => {
  const data = "x".repeat(300);
  const doc = `a\n\`\`\`canvas\n${data}\n\`\`\`\nb\n\`\`\`js\n${data}\n\`\`\``;
  const state = EditorState.create({ doc });
  expect(canvasBlocks(state).map(({ from, to }) => doc.slice(from, to))).toEqual([
    `\n${data}\n\`\`\``,
  ]);
});
