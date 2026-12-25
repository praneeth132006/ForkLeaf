import { describe, expect, it } from "vitest";
import { parseCanvas, readArgumentBoard } from "@forkleaf/markdown-engine";
import { argumentCanvas, argumentStats, mapArgument, readArgument } from "./argument-map";
import { noteMapMarkdown } from "./note-map";

const ESSAY = `---
title: Remote work
---

# Remote work makes teams more productive

## Fewer interruptions

People get longer stretches of focus at home. A 2023 Stanford study found output rose 13% [Bloom](https://example.com/bloom).

## Wider hiring

Teams can hire from anywhere, not just within a commute.

## Objections

Collaboration suffers without hallway conversations.

> Spontaneous meetings fell 40% after offices closed.
`;

describe("readArgument", () => {
  it("finds the claim, the reasons under headings, their evidence and the objections", () => {
    const shape = readArgument(ESSAY);
    expect(shape.claim.text).toBe("Remote work makes teams more productive");
    expect(shape.reasons.map((reason) => reason.text)).toEqual([
      "Fewer interruptions",
      "Wider hiring",
    ]);
    expect(shape.evidence).toHaveLength(1);
    expect(shape.evidence[0]).toMatchObject({ backs: 0, line: 9 });
    expect(shape.evidence[0]!.text).toContain("2023 Stanford study");
    expect(shape.objections.map((point) => point.text)).toEqual([
      "Collaboration suffers without hallway conversations.",
      "Spontaneous meetings fell 40% after offices closed.",
    ]);
  });

  it("marks a reason with nothing behind it as weak", () => {
    expect(argumentStats(readArgument(ESSAY))).toEqual({
      reasons: 2,
      weak: 1,
      evidence: 1,
      objections: 2,
    });
  });

  it("reads an argument written as plain paragraphs", () => {
    const shape = readArgument(
      [
        "Cities should build more bike lanes.",
        "",
        "First, cycling is the cheapest way to move people short distances.",
        "Protected lanes cut injuries by 45% in one survey.",
        "Moreover, bike lanes take cars off the road.",
        "However, shop owners worry about losing parking.",
      ].join("\n"),
    );
    expect(shape.claim.text).toBe("Cities should build more bike lanes.");
    expect(shape.reasons.map((reason) => reason.text)).toEqual([
      "First, cycling is the cheapest way to move people short distances.",
      "Moreover, bike lanes take cars off the road.",
    ]);
    expect(shape.evidence).toEqual([
      expect.objectContaining({
        backs: 0,
        text: "Protected lanes cut injuries by 45% in one survey.",
      }),
    ]);
    expect(shape.objections.map((point) => point.text)).toEqual([
      "However, shop owners worry about losing parking.",
    ]);
  });

  it("honours explicit labels", () => {
    const shape = readArgument(
      "Claim: Tests save time.\nReason: Bugs are caught early.\nEvidence: The 2024 incident log shows it.\nObjection: Tests take time to write.\nRebuttal: Less than debugging takes.",
    );
    expect(shape.claim.text).toBe("Tests save time.");
    expect(shape.reasons.map((reason) => reason.text)).toEqual(["Bugs are caught early."]);
    expect(shape.replies[0]).toMatchObject({ answers: 0, text: "Less than debugging takes." });
    expect(shape.evidence[0]).toMatchObject({ backs: 0, text: "The 2024 incident log shows it." });
    expect(shape.objections[0]!.text).toBe("Tests take time to write.");
  });

  it("falls back to the title when the note has no first line to stand on", () => {
    expect(readArgument("", "Untitled").claim.text).toBe("Untitled");
  });

  it("leaves out the /command being typed to make the map", () => {
    const shape = readArgument("# Claim\n\n## Objections\n\nIt costs too much.\n\n/argument");
    expect(shape.objections.map((point) => point.text)).toEqual(["It costs too much."]);
  });

  it("names a picture instead of leaving an empty piece of evidence", () => {
    const shape = readArgument(
      "# Claim\n\n## Step one\n\n![](assets/login%20page.png)\n\n![The admin panel](x.png)\n\n---",
    );
    expect(shape.evidence.map((point) => point.text)).toEqual([
      "Picture: login page.png",
      "Picture: The admin panel",
    ]);
  });

  it("keeps a citation with the sentence it follows", () => {
    const shape = readArgument(
      "# Claim\n\n## Why\n\nThe check was skipped. [1](https://example.com)\n\nIt was replayed. [1, 2]",
    );
    expect(shape.evidence.map((point) => point.text)).toEqual([
      "The check was skipped. 1",
      "It was replayed. [1, 2]",
    ]);
  });

  it("takes later titles and lines that are only bold as sections", () => {
    const shape = readArgument("# Claim\n\n# Setup\n\nA 2024 log.\n\n**Exploit**\n\nIn 2025.");
    expect(shape.reasons.map((point) => point.text)).toEqual(["Setup", "Exploit"]);
    expect(shape.evidence.map((point) => point.backs)).toEqual([0, 1]);
  });

  it("leaves code and flashcards out", () => {
    const shape = readArgument(
      "# Claim here\n\n```\nbecause 2024 data\n```\n\nWhy? :: Because 2024",
    );
    expect(shape.reasons).toEqual([]);
    expect(shape.evidence).toEqual([]);
  });
});

describe("argumentCanvas", () => {
  it("draws every point as a card with arrows to what it supports", () => {
    const canvas = argumentCanvas(readArgument(ESSAY));
    expect(canvas.nodes).toHaveLength(1 + 2 + 1 + 2);
    expect(canvas.edges).toHaveLength(2 + 1 + 2);

    const text = (id: string) =>
      (canvas.nodes.find((node) => node.id === id) as { text: string }).text;
    const claim = canvas.nodes.find((node) =>
      (node as { text?: string }).text?.startsWith("Claim\n"),
    )!;
    expect(claim.color).toBe("6");

    const weak = canvas.nodes.find((node) =>
      (node as { text?: string }).text?.includes("Wider hiring"),
    )!;
    expect(weak.color).toBe("1");
    expect((weak as { text: string }).text).toContain("No evidence yet");

    const labels = canvas.edges.map((edge) => [edge.label, text(edge.toNode).split("\n")[0]]);
    expect(labels).toEqual(
      expect.arrayContaining([
        ["supports", "Claim"],
        ["evidence", "Reason"],
        ["objects", "Claim"],
      ]),
    );
  });

  it("never overlaps two cards", () => {
    const canvas = argumentCanvas(readArgument(ESSAY));
    const boxes = canvas.nodes;
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
    }
  });

  it("round-trips through the canvas block it is inserted as", () => {
    const canvas = argumentCanvas(readArgument(ESSAY));
    const markdown = noteMapMarkdown(canvas);
    expect(markdown.startsWith("```canvas\n")).toBe(true);
    const parsed = parseCanvas(markdown.replace(/^```canvas\n/, "").replace(/\n```\n$/, ""));
    expect(parsed.problem).toBeNull();
    expect(parsed.dropped).toBe(0);
    expect(parsed.canvas.nodes).toHaveLength(canvas.nodes.length);
    expect(parsed.canvas.edges).toHaveLength(canvas.edges.length);
  });

  it("takes the stated thesis over the title, and leaves the bibliography out", () => {
    const shape = readArgument(
      `# Attention\n\nThis essay argues that phones harm focus.[^1]\n\n## Smaller risk of error\n\nPeople who are not interrupted slip less. Second, they finish sooner.\n\n## Possible objections\n\nPhones are useful.\n\n## Conclusion\n\nTherefore we should put them away.\n\n[^1]: Smith (2020), a study of 40% of users.\n`,
    );
    expect(shape.claim.text).toBe("This essay argues that phones harm focus.");
    expect(shape.reasons.map((each) => each.text)).toEqual(["Smaller risk of error"]);
    expect(shape.reasons[0]!.detail).toContain("Second, they finish sooner.");
    expect(shape.objections.map((each) => each.text)).toEqual(["Phones are useful."]);
    expect(shape.evidence).toEqual([]);
  });

  it("reads an essay with no headings, objection included", () => {
    const shape = readArgument(
      "# Positioning\n\nOps teams should keep launch docs in Git. Because it keeps history, nothing is lost. Some say Git is hard to learn.",
    );
    expect(shape.claim.text).toBe("Ops teams should keep launch docs in Git.");
    expect(shape.reasons).toHaveLength(1);
    expect(shape.objections.map((each) => each.text)).toEqual(["Some say Git is hard to learn."]);
  });

  it("does not draw the command that asked for the map", () => {
    const { markdown, notice } = mapArgument(
      "# Tests save time\n\nBecause bugs surface early, fixes are cheap.\n\n/argument\n",
      "Tests",
    );
    expect(markdown).not.toContain("/argument");
    expect(notice).toContain("Mapped 1 reason,");
  });

  it("draws a rebuttal as the answer to its objection", () => {
    const note = [
      "# Bike lanes make a city safer",
      "",
      "Reason: They keep cars away.",
      "Objection: They slow traffic down.",
      "Rebuttal: Traffic was as fast in the trial.",
    ].join("\n");
    const shape = readArgument(note);
    expect(shape.reasons).toHaveLength(1);
    const board = readArgumentBoard(argumentCanvas(shape))!;
    expect(board.objections[0]!.answers!.map((each) => each.text)).toEqual([
      "Traffic was as fast in the trial.",
    ]);
  });

  it.each([
    [
      "Spanish",
      "# Las ciudades necesitan más carriles bici\n\nPorque separan a los ciclistas de los coches. Según el ayuntamiento, hay menos heridos. Sin embargo, ocupan espacio.",
    ],
    [
      "French",
      "# Les villes ont besoin de pistes cyclables\n\nParce qu'elles séparent les vélos des voitures. Selon la mairie, il y a moins de blessés. Cependant, elles prennent de la place.",
    ],
    [
      "German",
      "# Städte brauchen mehr sichere Radwege\n\nWeil sie Räder von Autos trennen. Laut der Stadt gibt es weniger Verletzte. Allerdings brauchen sie Platz.",
    ],
    [
      "Portuguese",
      "# As cidades precisam de mais ciclovias\n\nPorque separam as bicicletas dos carros. De acordo com a prefeitura, há menos feridos. No entanto, ocupam espaço.",
    ],
    [
      "Hindi",
      "# शहरों को और साइकिल लेन की ज़रूरत है\n\nक्योंकि वे साइकिलों को कारों से अलग रखती हैं। नगर निगम के अनुसार घायल कम हुए हैं। हालांकि वे जगह लेती हैं।",
    ],
    [
      "Japanese",
      "# 都市にはもっと自転車道が必要である\n\nなぜなら自転車と車を分けるからだ。市の発表によるとけが人は減った。しかし場所を取る。",
    ],
    [
      "Chinese",
      "# 城市需要更多的自行车专用道\n\n因为它们把自行车和汽车分开。根据市政府的说法，受伤的人减少了。然而它们占用空间。",
    ],
  ])("reads an argument in %s", (_language, note) => {
    const shape = readArgument(note);
    expect(shape.claim.line).toBe(1);
    expect(shape.reasons).toHaveLength(1);
    expect(shape.evidence).toHaveLength(1);
    expect(shape.objections).toHaveLength(1);
  });

  it("does not take an English word for a foreign one", () => {
    const shape = readArgument("# Cities need bike lanes\n\nCar parks are full.\n\nWant a bike?");
    expect(shape.reasons).toEqual([]);
  });

  it("takes labels and headings in other languages", () => {
    const shape = readArgument(
      "Tesis: Leer ayuda.\nRazón: Enseña palabras.\nPrueba: Lo dice la maestra.\nObjeción: Lleva tiempo.\nRespuesta: Merece la pena.\n\n## Bibliografía\n\nPérez, 2020.",
    );
    expect(shape.claim.text).toBe("Leer ayuda.");
    expect(
      [shape.reasons, shape.evidence, shape.objections, shape.replies].map((x) => x.length),
    ).toEqual([1, 1, 1, 1]);
  });
});
