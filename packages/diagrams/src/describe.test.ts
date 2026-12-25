import { describe, expect, it } from "vitest";
import { describeDiagram, labelSvg } from "./describe";

describe("a diagram in words", () => {
  it("tells a flowchart as its arrows", () => {
    const { summary, lines } = describeDiagram(
      "flowchart TD\n  a[Write a note] -->|then| b[Save it]\n  b --> c[Share it]\n  d[Alone]",
    );
    expect(summary).toBe("Flowchart with 4 boxes: Write a note, Save it, Share it and Alone");
    expect(lines).toEqual(["Write a note → Save it (then)", "Save it → Share it", "Alone"]);
  });

  it("tells a sequence as who said what", () => {
    const { summary, lines } = describeDiagram(
      "sequenceDiagram\n  participant A as Browser\n  participant B as Server\n  A->>B: Save\n  B-->>A: Done",
    );
    expect(summary).toBe("Sequence diagram between Browser and Server, 2 messages");
    expect(lines).toEqual(["Browser to Server: Save", "Server to Browser: Done"]);
  });

  it("names a chart and gives its lines", () => {
    const { summary, lines } = describeDiagram('pie title Time\n  "Work" : 60\n  "Rest" : 40');
    expect(summary).toMatch(/^Pie chart/);
    expect(lines).toEqual(["Work : 60", "Rest : 40"]);
  });

  it("never fails on something half written", () => {
    expect(describeDiagram("").summary).toBeTruthy();
    expect(describeDiagram("flowchart TD\n a -->").summary).toBeTruthy();
  });
});

describe("labelSvg", () => {
  it("replaces the role and name mermaid gives, and escapes", () => {
    const out = labelSvg(
      '<svg id="x" role="graphics-document" aria-roledescription="f"><g/></svg>',
      'flowchart TD\n a["Say <b>hi</b> & go"]',
    );
    expect(out).toContain(
      '<svg id="x" role="img" aria-label="Flowchart with 1 box: Say hi &amp; go">',
    );
  });
});
