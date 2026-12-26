import { describe, expect, it } from "vitest";
import { DIAGRAM_TEMPLATES, DIAGRAM_TYPES, blankDiagram, isBlankDiagram } from "./templates";

describe("isBlankDiagram", () => {
  it("is true for nothing, and for every type as it starts", () => {
    expect(isBlankDiagram(" \n")).toBe(true);
    for (const { kind } of DIAGRAM_TYPES) expect(isBlankDiagram(blankDiagram(kind))).toBe(true);
    expect(isBlankDiagram("graph LR;")).toBe(true);
  });

  it("is false once anything has been added", () => {
    for (const { code } of DIAGRAM_TEMPLATES) expect(isBlankDiagram(code)).toBe(false);
    expect(isBlankDiagram("flowchart TD\n  %% to do: the login steps")).toBe(false);
    expect(isBlankDiagram("pie showData\n  title Where the week went")).toBe(false);
    expect(isBlankDiagram("gitGraph\n  commit\n  commit")).toBe(false);
  });
});
