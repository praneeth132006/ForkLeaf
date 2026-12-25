import { describe, expect, it } from "vitest";
import { canvasSvg, wrapText } from "./canvas-svg";

const card = (id: string, text: string, x: number) => ({
  ...{ id, type: "text" as const, text, x, y: 0 },
  ...{ width: 200, height: 100 },
});

describe("a board as a picture", () => {
  it("holds every card, its role and the arrows, with nothing left unescaped", () => {
    const { svg, width } = canvasSvg({
      nodes: [card("a", "Claim\n\nA < B & C", 0), card("b", "Plain", 300)],
      edges: [{ id: "e", fromNode: "b", toNode: "a", label: "supports" }],
    })!;
    expect(width).toBe(564);
    expect(svg).toContain(">CLAIM<");
    expect(svg).toContain("A &#60; B &#38; C");
    expect(svg).toContain(">supports<");
    expect(svg.match(/marker-end/g)).toHaveLength(1);
  });

  it("has no picture of an empty board", () => {
    expect(canvasSvg({ nodes: [], edges: [] })).toBeNull();
  });

  it("breaks lines at spaces, inside a long word, and in a script without spaces", () => {
    expect(wrapText("one two three", 60, 14)).toEqual(["one two", "three"]);
    expect(wrapText("x".repeat(30), 60, 14).length).toBeGreaterThan(2);
    expect(wrapText("自転車専用道路は街を安全にする", 60, 14).length).toBeGreaterThan(2);
  });

  it("marks words that do not fit the card", () => {
    const { svg } = canvasSvg({ nodes: [card("a", "word ".repeat(200), 0)], edges: [] })!;
    expect(svg).toContain("…");
  });
});
