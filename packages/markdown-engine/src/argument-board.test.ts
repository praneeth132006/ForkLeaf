import { describe, expect, it } from "vitest";
import { documentStats } from "./analyze";
import {
  addToArgument,
  layoutArgument,
  readArgumentBoard,
  setArgumentRole,
} from "./argument-board";
import { moveNodes, openingView, type Canvas } from "./canvas";
import { writeOutCanvases } from "./canvas-text";

const card = (id: string, text: string, color?: string) =>
  ({
    id,
    type: "text",
    text,
    x: 0,
    y: 0,
    width: 300,
    height: 100,
    ...(color ? { color } : {}),
  }) as const;
const arrow = (from: string, to: string) => ({ id: `${from}-${to}`, fromNode: from, toNode: to });

/** A claim with two reasons; many pieces of evidence behind the claim and the first reason. */
function board(evidence = 12): Canvas {
  const ids = Array.from({ length: evidence }, (_, index) => `e${index}`);
  return {
    nodes: [
      card("c", "Claim\n\nTests save time", "6"),
      card("r1", "Reason\n\nBugs are caught early", "4"),
      card("r2", "Reason\n\nThey document intent\n\n(No evidence yet)", "1"),
      card("o", "Objection\n\nThey take time to write", "2"),
      ...ids.map((id) => card(id, `Evidence\n\nFinding ${id}`, "5")),
    ],
    edges: [
      arrow("r1", "c"),
      arrow("r2", "c"),
      arrow("o", "c"),
      ...ids.map((id, index) => arrow(id, index % 2 ? "r1" : "c")),
    ],
  };
}

const overlapping = (canvas: Canvas) => {
  const cards = canvas.nodes.filter((node) => node.type !== "group");
  return cards.some((a, i) =>
    cards
      .slice(i + 1)
      .some(
        (b) =>
          a.x < b.x + b.width &&
          b.x < a.x + a.width &&
          a.y < b.y + b.height &&
          b.y < a.y + a.height,
      ),
  );
};

describe("an argument on a board", () => {
  it("reads the same argument before and after being laid out, twice", () => {
    const before = readArgumentBoard(board())!;
    expect(before.reasons.map((each) => each.evidence.length)).toEqual([6, 0]);
    expect(before.claim.evidence).toHaveLength(6);
    const once = layoutArgument(board());
    const twice = layoutArgument(once);
    expect(readArgumentBoard(once)).toEqual(before);
    expect(readArgumentBoard(twice)).toEqual(before);
    expect(twice.nodes).toHaveLength(once.nodes.length);
    expect(twice.edges).toHaveLength(once.edges.length);
  });

  it("draws one arrow for a frame of evidence instead of one each", () => {
    const canvas = layoutArgument(board(20));
    // Two reasons, an objection, and a frame each for the claim and a reason.
    expect(canvas.edges).toHaveLength(5);
    expect(overlapping(canvas)).toBe(false);
  });

  it("keeps cards and arrows that are not part of the argument", () => {
    const input = board();
    input.nodes.push(card("mine", "A thought of my own"));
    input.edges.push(arrow("e1", "mine"));
    const canvas = layoutArgument(input);
    expect(canvas.nodes.find((node) => node.id === "mine")).toBeTruthy();
    expect(canvas.edges.some((edge) => edge.id === "e1-mine")).toBe(true);
    expect(overlapping(canvas)).toBe(false);
  });

  it("clears a reason's red once it has evidence", () => {
    const { canvas } = addToArgument(layoutArgument(board()), "evidence", "A study", "r2");
    const reason = canvas.nodes.find((node) => node.id === "r2") as { text: string; color: string };
    expect(reason.text).not.toContain("No evidence yet");
    expect(reason.color).toBe("4");
    expect(readArgumentBoard(canvas)!.reasons[1]!.evidence[0]!.text).toBe("A study");
    expect(overlapping(canvas)).toBe(false);
  });

  it("carries framed evidence when the frame is moved", () => {
    const canvas = layoutArgument(board());
    const frame = canvas.nodes.find((node) => node.type === "group")!;
    const moved = moveNodes(canvas, new Set([frame.id]), 500, 0);
    expect(readArgumentBoard(moved)).toEqual(readArgumentBoard(canvas));
  });

  it("leaves a board that is not an argument alone", () => {
    const plain: Canvas = { nodes: [card("a", "First idea"), card("b", "Second")], edges: [] };
    expect(readArgumentBoard(plain)).toBeNull();
    expect(layoutArgument(plain)).toBe(plain);
  });

  it("opens a large board at a size that can be read", () => {
    const view = openingView(layoutArgument(board(30)), { width: 700, height: 380 });
    expect(view.zoom).toBeGreaterThanOrEqual(0.6);
  });

  it("gives a plain card a part in the argument, and points it at the claim", () => {
    const base = layoutArgument(board());
    const canvas = { ...base, nodes: [...base.nodes, card("n", "It is cheaper")] };
    expect(readArgumentBoard(canvas)!.others.map((each) => each.text)).toEqual(["It is cheaper"]);
    const read = readArgumentBoard(setArgumentRole(canvas, "n", "objection"))!;
    expect(read.objections.map((each) => each.text)).toContain("It is cheaper");
    expect(read.others).toEqual([]);
  });

  it("opens with nothing cut off at the left", () => {
    const canvas = layoutArgument(board());
    const left = Math.min(...canvas.nodes.map((node) => node.x));
    expect(openingView(canvas, { width: 700, height: 380 }, "left").x).toBeLessThanOrEqual(left);
  });

  it("is written out in words where it cannot be drawn, and not counted as prose", () => {
    const json = JSON.stringify(layoutArgument(board()), null, 2);
    const note = `Three words here\n\n\`\`\`canvas\n${json}\n\`\`\`\n\nAfter`;
    const written = writeOutCanvases(note);
    expect(written).toContain("**Claim:**");
    expect(written).toContain("- **Reason:**");
    expect(written).not.toContain('"nodes"');
    expect(written).toContain("After");
    expect(documentStats(note).words).toBe(4);
  });

  it("reads a reason joined to an objection as the answer to it", () => {
    const objection = readArgumentBoard(board())!.objections[0]!.id;
    const added = addToArgument(layoutArgument(board()), "reason", "It was checked", objection);
    const read = readArgumentBoard(added.canvas)!;
    expect(read.reasons).toHaveLength(2);
    expect(read.objections[0]!.answers!.map((each) => each.text)).toEqual(["It was checked"]);
    const laid = layoutArgument(added.canvas);
    expect(readArgumentBoard(laid)).toEqual(read);
    expect(overlapping(laid)).toBe(false);
    const card = laid.nodes.find((node) => node.id === added.id) as { text: string; x: number };
    expect(card.text).not.toContain("No evidence yet");
    expect(card.x).toBeLessThan(laid.nodes.find((node) => node.id === objection)!.x);
    const written = writeOutCanvases(`\`\`\`canvas\n${JSON.stringify(laid)}\n\`\`\`\n`);
    expect(written).toContain("  - **Answer:** It was checked");
  });
});
