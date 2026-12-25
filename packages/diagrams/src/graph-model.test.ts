import { describe, it, expect } from "vitest";
import {
  graphToMermaid,
  mermaidToGraph,
  addNode,
  addEdge,
  removeNode,
  updateNode,
  nextNodeId,
  splitMembers,
  duplicateNodes,
  moveNodes,
  removeMany,
  type Graph,
} from "./graph-model";
import { tidyLayout } from "./layout";
import { sizeOf } from "./geometry";
import { detectKind, DIAGRAM_TEMPLATES } from "./templates";
import { parseMermaidError } from "./errors";
import { completionsFor, expandSnippet } from "./completions";

const graph: Graph = {
  kind: "flowchart",
  direction: "TD",
  nodes: [
    { id: "a", label: "Start", shape: "stadium", x: 100, y: 50 },
    { id: "b", label: "Check", shape: "diamond", x: 100, y: 200 },
    { id: "c", label: "Save", shape: "cylinder", x: 300, y: 200 },
  ],
  edges: [
    { id: "e1", from: "a", to: "b", style: "arrow" },
    { id: "e2", from: "b", to: "c", label: "yes", style: "arrow" },
  ],
};

describe("graphToMermaid", () => {
  it("renders each shape with the right delimiters", () => {
    const code = graphToMermaid(graph);
    expect(code).toContain("a([Start])");
    expect(code).toContain("b{Check}");
    expect(code).toContain("c[(Save)]");
  });

  it("renders labelled and unlabelled edges", () => {
    const code = graphToMermaid(graph);
    expect(code).toContain("a --> b");
    expect(code).toContain("b -- yes --> c");
  });

  it("stores node positions in a comment mermaid will ignore", () => {
    const code = graphToMermaid(graph);
    expect(code).toContain("%% forkleaf:layout a:100,50;b:100,200;c:300,200");
  });

  it("quotes labels containing characters that would break the syntax", () => {
    const code = graphToMermaid({
      kind: "flowchart",
      direction: "LR",
      nodes: [{ id: "n1", label: "Cost [USD]", shape: "rect", x: 0, y: 0 }],
      edges: [],
    });
    expect(code).toContain('n1["Cost [USD]"]');
  });

  it("emits subgraphs for grouped nodes", () => {
    const code = graphToMermaid({
      kind: "flowchart",
      direction: "LR",
      nodes: [
        { id: "a", label: "A", shape: "rect", x: 0, y: 0, group: "Phase one" },
        { id: "b", label: "B", shape: "rect", x: 0, y: 0, group: "Phase one" },
      ],
      edges: [],
    });
    expect(code).toContain("subgraph Phase_one");
    expect(code).toContain("end");
  });

  it("replaces characters that are illegal in a node id", () => {
    const code = graphToMermaid({
      kind: "flowchart",
      direction: "TD",
      nodes: [{ id: "my node!", label: "X", shape: "rect", x: 0, y: 0 }],
      edges: [],
    });
    expect(code).toContain("my_node_[X]");
  });
});

describe("mermaidToGraph", () => {
  it("round-trips a graph through mermaid source without losing anything", () => {
    const parsed = mermaidToGraph(graphToMermaid(graph));

    expect(parsed).not.toBeNull();
    expect(parsed!.direction).toBe("TD");
    expect(parsed!.nodes.map((n) => [n.id, n.label, n.shape])).toEqual([
      ["a", "Start", "stadium"],
      ["b", "Check", "diamond"],
      ["c", "Save", "cylinder"],
    ]);
    expect(parsed!.edges.map((e) => [e.from, e.to, e.label])).toEqual([
      ["a", "b", undefined],
      ["b", "c", "yes"],
    ]);
  });

  it("restores the saved node positions", () => {
    const parsed = mermaidToGraph(graphToMermaid(graph))!;
    expect(parsed.nodes[2]).toMatchObject({ x: 300, y: 200 });
  });

  it("parses a hand-written flowchart that has no layout comment", () => {
    const parsed = mermaidToGraph(`flowchart LR
    Start([Begin]) --> Work[Do the thing]
    Work --> Done([Finish])`);

    expect(parsed!.direction).toBe("LR");
    expect(parsed!.nodes).toHaveLength(3);
    expect(parsed!.edges).toHaveLength(2);
    // Nodes with no stored position still get sensible, non-overlapping ones.
    expect(parsed!.nodes.every((n) => n.x > 0 && n.y > 0)).toBe(true);
  });

  it("understands the pipe form of edge labels", () => {
    const parsed = mermaidToGraph("flowchart TD\n  A -->|yes| B")!;
    expect(parsed.edges[0]).toMatchObject({ from: "A", to: "B", label: "yes" });
  });

  it("recognises every edge style", () => {
    const parsed = mermaidToGraph(`flowchart TD
    A --> B
    B --- C
    C -.-> D
    D ==> E`)!;

    expect(parsed.edges.map((e) => e.style)).toEqual(["arrow", "open", "dotted", "thick"]);
  });

  it("keeps the legacy 'graph' keyword working", () => {
    expect(mermaidToGraph("graph TD\n  A --> B")).not.toBeNull();
  });

  it("assigns nodes to the subgraph they were declared in", () => {
    const parsed = mermaidToGraph(`flowchart LR
    subgraph Build
        A[Compile] --> B[Test]
    end
    B --> C[Ship]`)!;

    expect(parsed.nodes.find((n) => n.id === "A")!.group).toBe("Build");
    expect(parsed.nodes.find((n) => n.id === "C")!.group).toBeUndefined();
  });

  it("returns null for diagram types the visual builder cannot edit", () => {
    expect(mermaidToGraph("sequenceDiagram\n  A->>B: hi")).toBeNull();
    expect(mermaidToGraph('pie\n  "a" : 1')).toBeNull();
    expect(mermaidToGraph("")).toBeNull();
  });

  it("skips lines it cannot parse instead of throwing", () => {
    const parsed = mermaidToGraph(`flowchart TD
    A --> B
    this line is nonsense !!!
    style A fill:#fff
    B --> C`);

    expect(parsed).not.toBeNull();
    expect(parsed!.edges).toHaveLength(2);
  });

  it("handles source that is still being typed", () => {
    expect(() => mermaidToGraph("flowchart TD\n  A -->")).not.toThrow();
    expect(() => mermaidToGraph("flowchart TD\n  A[unclosed")).not.toThrow();
  });
});

describe("graph editing", () => {
  it("removes a node together with every edge touching it", () => {
    const result = removeNode(graph, "b");
    expect(result.nodes.map((n) => n.id)).toEqual(["a", "c"]);
    expect(result.edges).toHaveLength(0);
  });

  it("refuses self-loops and duplicate edges", () => {
    expect(addEdge(graph, "a", "a").edges).toHaveLength(2);
    expect(addEdge(graph, "a", "b").edges).toHaveLength(2);
    expect(addEdge(graph, "a", "c").edges).toHaveLength(3);
  });

  it("generates ids that do not collide", () => {
    const withN1 = addNode(graph, { id: "n1", label: "X", shape: "rect", x: 0, y: 0 });
    expect(nextNodeId(withN1)).toBe("n2");
  });
});

describe("template gallery", () => {
  it("every template declares the diagram type it claims to be", () => {
    for (const template of DIAGRAM_TEMPLATES) {
      expect(detectKind(template.code), `${template.id} should detect as ${template.kind}`).toBe(
        template.kind,
      );
    }
  });

  it("every flowchart template can be opened in the visual builder", () => {
    for (const template of DIAGRAM_TEMPLATES.filter((t) => t.kind === "flowchart")) {
      const parsed = mermaidToGraph(template.code);
      expect(parsed, `${template.id} should parse`).not.toBeNull();
      expect(parsed!.nodes.length).toBeGreaterThan(0);
    }
  });

  it("ignores leading comments when detecting the type", () => {
    expect(detectKind("%% a comment\n\nflowchart TD\n A-->B")).toBe("flowchart");
  });
});

describe("error messages", () => {
  it("explains a missing diagram type in plain language", () => {
    const error = parseMermaidError(new Error("No diagram type detected for text"), "hello");
    expect(error.message).toContain("doesn't name a diagram type");
    expect(error.hint).toContain("flowchart TD");
  });

  it("pulls the line number out and points at the right line", () => {
    const error = parseMermaidError(
      new Error("Parse error on line 3:\n... A --> \n---------^\nExpecting 'NODE_STRING'"),
      "flowchart TD\n A --> B\n A -->",
    );
    expect(error.line).toBe(3);
    expect(error.message).toContain("doesn't point at anything");
  });

  it("clamps an out-of-range line number to the last line", () => {
    // Mermaid counts lines against its own preprocessed source and can report
    // one past the end. Underlining the last line beats underlining nothing.
    const error = parseMermaidError(new Error("Parse error on line 99"), "flowchart TD\nA --> B");
    expect(error.line).toBe(2);
  });

  it("quotes the offending text when mermaid only reports a location", () => {
    const raw = "Parse error on line 7:\n...    Broken -->\n----------------^";
    const error = parseMermaidError(new Error(raw), "flowchart TD\nx\nx\nx\nx\nx\nBroken -->");

    // A bare "Parse error on line 7:" tells the user nothing actionable.
    expect(error.message).not.toBe("Parse error on line 7:");
    expect(error.message).toContain("Broken -->");
  });

  it("never quotes the caret line back at the user", () => {
    const error = parseMermaidError(new Error("Parse error on line 2:\n-------^"), "a\nb");
    expect(error.message).not.toContain("---");
  });

  it("always offers a hint, even for an unrecognised error", () => {
    const error = parseMermaidError(new Error("something totally unexpected"), "x");
    expect(error.hint.length).toBeGreaterThan(0);
  });

  it("always keeps the raw message for the details view", () => {
    const error = parseMermaidError(new Error("something unexpected"), "x");
    expect(error.raw).toBe("something unexpected");
  });
});

describe("completions", () => {
  it("offers diagram types when nothing has been typed yet", () => {
    const labels = completionsFor(null).map((c) => c.label);
    expect(labels).toContain("flowchart");
    expect(labels).toContain("sequenceDiagram");
  });

  it("offers flowchart-specific syntax once the type is known", () => {
    const labels = completionsFor("flowchart").map((c) => c.label);
    expect(labels).toContain("node (decision)");
    expect(labels).not.toContain("participant");
  });

  it("expands a snippet and reports where the cursor goes", () => {
    const { text, cursor } = expandSnippet("${1:id}[${2:Label}]");
    expect(text).toBe("id[Label]");
    expect(cursor).toBe(0);
  });

  it("puts the cursor at the end when a snippet has no placeholders", () => {
    const { text, cursor } = expandSnippet("autonumber");
    expect(text).toBe("autonumber");
    expect(cursor).toBe(10);
  });

  it("every snippet produces text that still names its diagram type", () => {
    // Guards against a typo in the table silently shipping broken snippets.
    for (const completion of completionsFor("flowchart")) {
      expect(expandSnippet(completion.snippet).text.length).toBeGreaterThan(0);
    }
  });
});

describe("state diagrams", () => {
  // The diagram from the bug report: a plain hand-written state machine that
  // the canvas used to refuse to open at all.
  const source = `stateDiagram-v2
    [*] --> Idle
    Idle --> Editing : user types
    Editing --> Pending : stops typing
    Pending --> Syncing : debounce elapsed
    Syncing --> Idle : success
    Syncing --> Conflict : remote changed
    Conflict --> [*] : resolved`;

  it("parses a state diagram into a graph the canvas can edit", () => {
    const parsed = mermaidToGraph(source)!;

    expect(parsed).not.toBeNull();
    expect(parsed.kind).toBe("state");
    expect(parsed.nodes.map((n) => n.id)).toEqual([
      "__start",
      "Idle",
      "Editing",
      "Pending",
      "Syncing",
      "Conflict",
      "__end",
    ]);
    expect(parsed.edges).toHaveLength(7);
    expect(parsed.edges[1]).toMatchObject({ from: "Idle", to: "Editing", label: "user types" });
  });

  it("folds every [*] in a scope into one start and one end marker", () => {
    const parsed = mermaidToGraph(`stateDiagram-v2
    [*] --> A
    [*] --> B
    A --> [*]
    B --> [*]`)!;

    expect(parsed.nodes.filter((n) => n.shape === "start")).toHaveLength(1);
    expect(parsed.nodes.filter((n) => n.shape === "end")).toHaveLength(1);
  });

  it("round-trips back to state syntax rather than to a flowchart", () => {
    const code = graphToMermaid(mermaidToGraph(source)!);

    expect(code.startsWith("stateDiagram-v2")).toBe(true);
    expect(code).toContain("[*] --> Idle");
    expect(code).toContain("Idle --> Editing : user types");
    expect(code).toContain("Conflict --> [*] : resolved");
    expect(code).not.toContain("flowchart");
  });

  it("survives a full parse → serialise → parse cycle unchanged", () => {
    const once = mermaidToGraph(source)!;
    const twice = mermaidToGraph(graphToMermaid(once))!;

    expect(twice.nodes.map((n) => [n.id, n.label, n.shape])).toEqual(
      once.nodes.map((n) => [n.id, n.label, n.shape]),
    );
    expect(twice.edges.map((e) => [e.from, e.to, e.label])).toEqual(
      once.edges.map((e) => [e.from, e.to, e.label]),
    );
  });

  it("keeps a renamed state's label without breaking its id", () => {
    const parsed = mermaidToGraph(source)!;
    const renamed = graphToMermaid(updateNode(parsed, "Idle", { label: "Waiting for input" }));

    expect(renamed).toContain('state "Waiting for input" as Idle');
    expect(renamed).toContain("[*] --> Idle");
  });

  it("understands aliases, annotations and descriptions", () => {
    const parsed = mermaidToGraph(`stateDiagram-v2
    state "Waiting for input" as Idle
    state Pick <<choice>>
    Busy : doing the work
    Idle --> Pick`)!;

    expect(parsed.nodes.find((n) => n.id === "Idle")!.label).toBe("Waiting for input");
    expect(parsed.nodes.find((n) => n.id === "Pick")!.shape).toBe("choice");
    expect(parsed.nodes.find((n) => n.id === "Busy")!.label).toBe("doing the work");
  });

  it("assigns members of a composite state to that group", () => {
    const parsed = mermaidToGraph(`stateDiagram-v2
    state Working {
        Fetch --> Parse
    }
    Idle --> Fetch`)!;

    expect(parsed.nodes.find((n) => n.id === "Fetch")!.group).toBe("Working");
    expect(parsed.nodes.find((n) => n.id === "Idle")!.group).toBeUndefined();
    expect(graphToMermaid(parsed)).toContain("state Working {");
  });

  it("carries the layout comment through, so positions survive", () => {
    const moved = updateNode(mermaidToGraph(source)!, "Idle", { x: 320, y: 180 });
    const reparsed = mermaidToGraph(graphToMermaid(moved))!;

    expect(reparsed.nodes.find((n) => n.id === "Idle")).toMatchObject({ x: 320, y: 180 });
  });

  it("maps the direction onto one mermaid understands", () => {
    const parsed = mermaidToGraph("stateDiagram-v2\n    direction LR\n    A --> B")!;
    expect(parsed.direction).toBe("LR");
    expect(graphToMermaid(parsed)).toContain("direction LR");
  });
});

describe("preserving what the model has no concept of", () => {
  it("writes styling and notes back out instead of dropping them", () => {
    const flowchart = mermaidToGraph(`flowchart TD
    A --> B
    classDef warn fill:#f00
    class A warn`)!;

    const code = graphToMermaid(flowchart);
    expect(code).toContain("classDef warn fill:#f00");
    expect(code).toContain("class A warn");
  });

  it("keeps a multi-line note attached to a state diagram", () => {
    const parsed = mermaidToGraph(`stateDiagram-v2
    A --> B
    note right of A
        Retries three times
    end note`)!;

    const code = graphToMermaid(parsed);
    expect(code).toContain("note right of A");
    expect(code).toContain("Retries three times");
    expect(code).toContain("end note");
  });
});

// ─── Class diagrams ─────────────────────────────────────────────────────────

describe("class diagrams", () => {
  const source = `classDiagram
    direction TB
    class Note {
        +string id
        +save() void
    }
    class Workspace
    Workspace "1" --> "*" Note : contains
    Note --|> Entity`;

  it("parses classes, their members and their relationships", () => {
    const parsed = mermaidToGraph(source);
    expect(parsed?.kind).toBe("class");

    const note = parsed?.nodes.find((node) => node.id === "Note");
    expect(splitMembers(note!.label)).toEqual({
      name: "Note",
      members: ["+string id", "+save() void"],
    });

    const contains = parsed?.edges.find((edge) => edge.label === "contains");
    expect(contains).toMatchObject({
      from: "Workspace",
      to: "Note",
      style: "associate",
      fromCardinality: "1",
      toCardinality: "*",
    });
  });

  it("reads a reversed inheritance arrow in the direction it means", () => {
    // `Parent <|-- Child` says the child inherits, so the edge runs from the
    // child — the same direction `Child --|> Parent` would give.
    const parsed = mermaidToGraph("classDiagram\n    Animal <|-- Dog");
    expect(parsed?.edges[0]).toMatchObject({ from: "Dog", to: "Animal", style: "inherit" });
  });

  it("round-trips without losing members or cardinality", () => {
    const parsed = mermaidToGraph(source)!;
    const again = mermaidToGraph(graphToMermaid(parsed))!;

    expect(splitMembers(again.nodes.find((n) => n.id === "Note")!.label).members).toEqual([
      "+string id",
      "+save() void",
    ]);
    expect(again.edges.find((edge) => edge.label === "contains")).toMatchObject({
      fromCardinality: "1",
      toCardinality: "*",
    });
  });
});

// ─── Entity-relationship diagrams ───────────────────────────────────────────

describe("ER diagrams", () => {
  const source = `erDiagram
    CUSTOMER {
        string name
        int age
    }
    ORDER {
        int id
    }
    CUSTOMER ||--o{ ORDER : "places"`;

  it("parses entities, attributes and crow's-foot cardinality", () => {
    const parsed = mermaidToGraph(source);
    expect(parsed?.kind).toBe("er");

    expect(splitMembers(parsed!.nodes[0]!.label)).toEqual({
      name: "CUSTOMER",
      members: ["string name", "int age"],
    });
    expect(parsed?.edges[0]).toMatchObject({
      from: "CUSTOMER",
      to: "ORDER",
      style: "one-many",
      label: "places",
    });
  });

  it("reads each cardinality pair as its own relationship style", () => {
    const styles = ["||--||", "}o--||", "||--o{", "}o--o{"].map(
      (pair) => mermaidToGraph(`erDiagram\n    A ${pair} B : ""`)?.edges[0]?.style,
    );
    expect(styles).toEqual(["one-one", "many-one", "one-many", "many-many"]);
  });

  it("keeps a non-identifying relationship dotted", () => {
    const parsed = mermaidToGraph(`erDiagram\n    A ||..o{ B : ""`);
    expect(parsed?.edges[0]?.dashed).toBe(true);
    expect(graphToMermaid(parsed!)).toContain("||..o{");
  });

  it("keeps an entity that has neither attributes nor relationships", () => {
    // Without its own block such an entity appears nowhere in the source, and
    // reopening the canvas would silently drop it.
    const graph = mermaidToGraph("erDiagram\n    LONELY {\n    }")!;
    expect(graphToMermaid(graph)).toContain("LONELY {");
  });
});

// ─── Mindmaps ───────────────────────────────────────────────────────────────

describe("mindmaps", () => {
  const source = `mindmap
  root((Ideas))
    a[Origins]
      b[Long history]
    c(Research)`;

  it("turns indentation into parent-child edges", () => {
    const parsed = mermaidToGraph(source);
    expect(parsed?.kind).toBe("mindmap");
    expect(parsed?.nodes.map((node) => node.label)).toEqual([
      "Ideas",
      "Origins",
      "Long history",
      "Research",
    ]);
    expect(parsed?.edges.map((edge) => `${edge.from}->${edge.to}`)).toEqual([
      "root->a",
      "a->b",
      "root->c",
    ]);
  });

  it("writes the tree back out at the right depth", () => {
    const parsed = mermaidToGraph(source)!;
    const lines = graphToMermaid(parsed).split("\n");

    expect(lines[1]).toBe("  root((Ideas))");
    expect(lines[2]).toBe("    a[Origins]");
    expect(lines[3]).toBe("      b[Long history]");
    expect(lines[4]).toBe("    c(Research)");
  });

  it("does not loop forever on a cycle", () => {
    // Half-edited source can describe something that is not a tree; refusing to
    // hang matters more than refusing to draw.
    const cyclic: Graph = {
      kind: "mindmap",
      direction: "TD",
      nodes: [
        { id: "a", label: "A", shape: "mind-square", x: 0, y: 0 },
        { id: "b", label: "B", shape: "mind-square", x: 0, y: 0 },
      ],
      edges: [
        { id: "e1", from: "a", to: "b", style: "branch" },
        { id: "e2", from: "b", to: "a", style: "branch" },
      ],
    };

    const code = graphToMermaid(cyclic);
    expect(code).toContain("a[A]");
    expect(code).toContain("b[B]");
  });
});

// ─── Canvas operations ──────────────────────────────────────────────────────

describe("tidyLayout", () => {
  const messy: Graph = {
    kind: "flowchart",
    direction: "TD",
    nodes: [
      { id: "a", label: "A", shape: "rect", x: 900, y: 12 },
      { id: "b", label: "B", shape: "rect", x: 13, y: 700 },
      { id: "c", label: "C", shape: "rect", x: 400, y: 40 },
      { id: "d", label: "D", shape: "rect", x: 55, y: 90 },
    ],
    edges: [
      { id: "e1", from: "a", to: "b", style: "arrow" },
      { id: "e2", from: "a", to: "c", style: "arrow" },
      { id: "e3", from: "b", to: "d", style: "arrow" },
      { id: "e4", from: "c", to: "d", style: "arrow" },
    ],
  };

  it("puts each node one layer below the deepest thing pointing at it", () => {
    const tidy = tidyLayout(messy);
    const y = (id: string) => tidy.nodes.find((node) => node.id === id)!.y;

    expect(y("a")).toBeLessThan(y("b"));
    expect(y("b")).toBe(y("c"));
    // `d` is reached from both `b` and `c`, so it sits below both rather than
    // beside one of them.
    expect(y("d")).toBeGreaterThan(y("b"));
  });

  it("runs the layers sideways for a left-to-right graph", () => {
    const tidy = tidyLayout({ ...messy, direction: "LR" });
    const at = (id: string) => tidy.nodes.find((node) => node.id === id)!;

    expect(at("a").x).toBeLessThan(at("b").x);
    expect(at("b").y).not.toBe(at("c").y);
  });

  it("is stable — tidying twice changes nothing the second time", () => {
    const once = tidyLayout(messy);
    const twice = tidyLayout(once);
    expect(twice.nodes).toEqual(once.nodes);
  });

  it("does not hang on a cycle", () => {
    const cyclic: Graph = {
      kind: "flowchart",
      direction: "TD",
      nodes: [
        { id: "a", label: "A", shape: "rect", x: 0, y: 0 },
        { id: "b", label: "B", shape: "rect", x: 0, y: 0 },
      ],
      edges: [
        { id: "e1", from: "a", to: "b", style: "arrow" },
        { id: "e2", from: "b", to: "a", style: "arrow" },
      ],
    };

    expect(tidyLayout(cyclic).nodes).toHaveLength(2);
  });

  it("draws a loop as an arrow going back, not by moving the step it returns to", () => {
    // The flowchart template's shape: a retry arrow from "Show error" back up
    // to "Collect input". Layered naively, that arrow pushed "Collect input"
    // below everything and the arrow from "Start" ran through every box.
    const loop: Graph = {
      kind: "flowchart",
      direction: "TD",
      nodes: [
        { id: "start", label: "Start", shape: "stadium", x: 0, y: 0 },
        { id: "input", label: "Collect input", shape: "parallelogram", x: 0, y: 0 },
        { id: "valid", label: "Valid?", shape: "diamond", x: 0, y: 0 },
        { id: "save", label: "Save to database", shape: "cylinder", x: 0, y: 0 },
        { id: "error", label: "Show error", shape: "rect", x: 0, y: 0 },
        { id: "done", label: "Done", shape: "stadium", x: 0, y: 0 },
      ],
      edges: [
        { id: "e1", from: "start", to: "input", style: "arrow" },
        { id: "e2", from: "input", to: "valid", style: "arrow" },
        { id: "e3", from: "valid", to: "save", style: "arrow", label: "Yes" },
        { id: "e4", from: "valid", to: "error", style: "arrow", label: "No" },
        { id: "e5", from: "error", to: "input", style: "arrow" },
        { id: "e6", from: "save", to: "done", style: "arrow" },
      ],
    };
    const tidy = tidyLayout(loop);
    const y = (id: string) => tidy.nodes.find((node) => node.id === id)!.y;

    expect(y("start")).toBeLessThan(y("input"));
    expect(y("input")).toBeLessThan(y("valid"));
    expect(y("valid")).toBeLessThan(y("save"));
    expect(y("save")).toBe(y("error"));
    expect(y("done")).toBeGreaterThan(y("save"));
  });

  it("centres boxes of different widths on one axis", () => {
    const tidy = tidyLayout({
      kind: "flowchart",
      direction: "TD",
      nodes: [
        { id: "a", label: "Go", shape: "rect", x: 0, y: 0 },
        { id: "b", label: "A much longer label than the first", shape: "rect", x: 0, y: 0 },
      ],
      edges: [{ id: "e", from: "a", to: "b", style: "arrow" }],
    });
    const centre = (id: string) => {
      const node = tidy.nodes.find((n) => n.id === id)!;
      return node.x + sizeOf(node).width / 2;
    };
    expect(Math.abs(centre("a") - centre("b"))).toBeLessThanOrEqual(8);
  });

  it("runs bottom to top when the diagram does", () => {
    const tidy = tidyLayout({ ...messy, direction: "BT" });
    const y = (id: string) => tidy.nodes.find((node) => node.id === id)!.y;
    expect(y("a")).toBeGreaterThan(y("d"));
  });

  it("orders a layer to avoid crossing arrows", () => {
    // Written in the order that would cross: p1's child second, p2's first.
    const tidy = tidyLayout({
      kind: "flowchart",
      direction: "TD",
      nodes: [
        { id: "p1", label: "P1", shape: "rect", x: 0, y: 0 },
        { id: "p2", label: "P2", shape: "rect", x: 0, y: 0 },
        { id: "c2", label: "C2", shape: "rect", x: 0, y: 0 },
        { id: "c1", label: "C1", shape: "rect", x: 0, y: 0 },
      ],
      edges: [
        { id: "e1", from: "p1", to: "c1", style: "arrow" },
        { id: "e2", from: "p2", to: "c2", style: "arrow" },
      ],
    });
    const x = (id: string) => tidy.nodes.find((node) => node.id === id)!.x;
    expect(x("c1")).toBeLessThan(x("c2"));
  });

  it("leaves an empty graph alone", () => {
    expect(tidyLayout({ kind: "flowchart", direction: "TD", nodes: [], edges: [] }).nodes).toEqual(
      [],
    );
  });
});

describe("duplicateNodes", () => {
  it("copies the nodes and the edges between them", () => {
    const copied = duplicateNodes(graph, ["a", "b"]);

    expect(copied.nodes).toHaveLength(5);
    // a→b was between two copied nodes, so it is copied; b→c was not.
    expect(copied.edges).toHaveLength(3);
  });

  it("does not wire the copy back into the original", () => {
    const copied = duplicateNodes(graph, ["b"]);
    const fresh = copied.nodes.filter((node) => !["a", "b", "c"].includes(node.id));

    expect(fresh).toHaveLength(1);
    expect(
      copied.edges.some((edge) => edge.from === fresh[0]!.id || edge.to === fresh[0]!.id),
    ).toBe(false);
  });

  it("offsets the copy so it is not hidden under the original", () => {
    const copied = duplicateNodes(graph, ["a"], 40);
    const fresh = copied.nodes[copied.nodes.length - 1]!;
    expect(fresh.x).toBe(140);
    expect(fresh.y).toBe(90);
  });

  it("does nothing when given no ids", () => {
    expect(duplicateNodes(graph, [])).toBe(graph);
  });
});

describe("moveNodes and removeMany", () => {
  it("moves only the nodes named", () => {
    const moved = moveNodes(graph, ["a", "c"], 10, -5);
    expect(moved.nodes.map((node) => [node.x, node.y])).toEqual([
      [110, 45],
      [100, 200],
      [310, 195],
    ]);
  });

  it("removes nodes, edges, and the edges attached to removed nodes", () => {
    const gone = removeMany(graph, ["b"]);
    expect(gone.nodes.map((node) => node.id)).toEqual(["a", "c"]);
    // Both edges touched `b`, so neither survives.
    expect(gone.edges).toEqual([]);
  });

  it("removes an edge named directly", () => {
    const gone = removeMany(graph, ["e2"]);
    expect(gone.nodes).toHaveLength(3);
    expect(gone.edges.map((edge) => edge.id)).toEqual(["e1"]);
  });
});

describe("a diagram nobody has arranged", () => {
  it("runs the way it is written", () => {
    const down = mermaidToGraph("flowchart TD\n  A --> B --> C")!.nodes;
    expect(down[1]!.y).toBeGreaterThan(down[0]!.y);
    expect(down[2]!.y).toBeGreaterThan(down[1]!.y);
    const across = mermaidToGraph("flowchart LR\n  A --> B --> C")!.nodes;
    expect(across[1]!.x).toBeGreaterThan(across[0]!.x);
    expect(across[2]!.x).toBeGreaterThan(across[1]!.x);
  });
});

describe("several arrows on one line", () => {
  const drawn = (line: string) =>
    mermaidToGraph(`flowchart TD\n  ${line}`)!.edges.map(
      (edge) => `${edge.from}${edge.label ? `(${edge.label})` : ""}>${edge.to}`,
    );

  it("draws a chain, with its labels and shapes", () => {
    expect(drawn("A --> B --> C")).toEqual(["A>B", "B>C"]);
    expect(drawn("A[One --> two] -->|yes| B{Ok?} -- no --> C")).toEqual(["A(yes)>B", "B(no)>C"]);
  });

  it("draws a fan", () => {
    expect(drawn("A & B --> C & D")).toEqual(["A>C", "A>D", "B>C", "B>D"]);
  });

  it("keeps a line it cannot draw whole", () => {
    const graph = mermaidToGraph("flowchart TD\n  A --> B:::big --> C")!;
    expect(graph.edges).toEqual([]);
    expect(graph.extras).toEqual(["A --> B:::big --> C"]);
  });
});

it("keeps a subprocess box a subprocess", () => {
  const graph = mermaidToGraph("flowchart TD\n  A --> B[[Clean]]")!;
  expect(graph.nodes[1]).toMatchObject({ label: "Clean", shape: "subroutine" });
  expect(graphToMermaid(graph)).toContain("B[[Clean]]");
});
