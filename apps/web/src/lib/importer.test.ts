import { describe, expect, it } from "vitest";
import { parseDocument } from "@forkleaf/markdown-engine";
import { cleanNotionSegment, planImport, type ImportInput } from "./importer";

const file = (path: string, content: string | Uint8Array, type = "text/markdown"): ImportInput => ({
  path,
  file: new File([content as BlobPart], path.split("/").pop()!, { type }),
});

describe("cleanNotionSegment", () => {
  it("removes the id Notion appends, from pages and folders", () => {
    expect(cleanNotionSegment("Project Plan 1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d.md")).toBe(
      "Project Plan.md",
    );
    expect(cleanNotionSegment("Projects 1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d")).toBe("Projects");
    expect(cleanNotionSegment("Plain name.md")).toBe("Plain name.md");
    // A page called only by its id keeps it rather than becoming nameless.
    expect(cleanNotionSegment("1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d.md")).toBe(
      "1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d.md",
    );
  });
});

describe("planImport — Obsidian", () => {
  const vault = [
    file(
      "My Vault/Ideas/Launch.md",
      "# Launch\n\n![[chart.png]]\n\n![[diagram.png|400]]\n\n![[Roadmap]] and [[Roadmap]]",
    ),
    file("My Vault/Roadmap.md", "---\ntags: [plan]\n---\n\n# Roadmap"),
    file("My Vault/attachments/chart.png", new Uint8Array([137, 80, 78, 71]), "image/png"),
    file("My Vault/attachments/diagram.png", new Uint8Array([137, 80, 78, 71]), "image/png"),
    file("My Vault/.obsidian/workspace.json", "{}", "application/json"),
    file("My Vault/.trash/old.md", "# Deleted"),
    file("My Vault/archive.zip", "zip", "application/zip"),
  ];

  it("keeps the vault's folders under the destination, and skips settings and trash silently", async () => {
    const plan = await planImport(vault, {
      source: "obsidian",
      destination: "Imported/Obsidian",
      taken: [],
    });
    expect(plan.notes.map((note) => note.path).sort()).toEqual([
      "Imported/Obsidian/Ideas/Launch.md",
      "Imported/Obsidian/Roadmap.md",
    ]);
    expect(plan.assets.map((asset) => asset.path).sort()).toEqual([
      "Imported/Obsidian/attachments/chart.png",
      "Imported/Obsidian/attachments/diagram.png",
    ]);
    expect(plan.skipped).toEqual([
      {
        path: "archive.zip",
        reason: "Not a note, and not a picture, PDF or recording ForkLeaf can keep.",
      },
    ]);
  });

  it("turns picture embeds into markdown images, and note embeds into links", async () => {
    const plan = await planImport(vault, {
      source: "obsidian",
      destination: "Imported",
      taken: [],
    });
    const launch = plan.notes.find((note) => note.path === "Imported/Ideas/Launch.md")!;
    expect(launch.content).toBe(
      "# Launch\n\n![](../attachments/chart.png)\n\n![|400](../attachments/diagram.png)\n\n[[Roadmap]] and [[Roadmap]]",
    );
    expect(plan.linksRewritten).toBe(3);
    // Front matter comes across untouched.
    expect(plan.notes.find((note) => note.path === "Imported/Roadmap.md")!.content).toContain(
      "tags: [plan]",
    );
  });

  it("never overwrites something already in the notebook", async () => {
    const plan = await planImport(vault, {
      source: "obsidian",
      destination: "Imported",
      taken: ["Imported/Roadmap.md"],
    });
    expect(plan.notes.map((note) => note.path)).toContain("Imported/Roadmap-2.md");
  });
});

describe("planImport — Notion", () => {
  const id = "0123456789abcdef0123456789abcdef";
  const other = "fedcba9876543210fedcba9876543210";
  const exportFolder = [
    file(
      `Export-abc/Home ${id}.md`,
      `# Home\n\nSee [Project Plan](Projects%20${other}/Project%20Plan%20${id}.md) and [the site](https://notion.so/x).\n\n![Chart](Home%20${id}/chart.png)`,
    ),
    file(
      `Export-abc/Projects ${other}/Project Plan ${id}.md`,
      `# Project Plan\n\nBack to [Home](../Home%20${id}.md#top)`,
    ),
    file(`Export-abc/Home ${id}/chart.png`, new Uint8Array([1, 2, 3]), "image/png"),
    file(`Export-abc/Tasks ${other}.csv`, "Name,Status", "text/csv"),
  ];

  it("removes Notion's ids from every name and rewrites links to match", async () => {
    const plan = await planImport(exportFolder, {
      source: "notion",
      destination: "Imported/Notion",
      taken: [],
    });
    expect(plan.notes.map((note) => note.path).sort()).toEqual([
      "Imported/Notion/Home.md",
      "Imported/Notion/Projects/Project Plan.md",
    ]);
    expect(plan.assets.map((asset) => asset.path)).toEqual(["Imported/Notion/Home/chart.png"]);

    const home = plan.notes.find((note) => note.path === "Imported/Notion/Home.md")!;
    expect(home.content).toContain("[Project Plan](Projects/Project%20Plan.md)");
    expect(home.content).toContain("[the site](https://notion.so/x)");
    expect(home.content).toContain("![Chart](Home/chart.png)");

    const planDoc = plan.notes.find((note) => note.path.endsWith("Project Plan.md"))!;
    expect(planDoc.content).toContain("[Home](../Home.md#top)");
    expect(plan.linksRewritten).toBe(3);
  });

  it("turns a database into notes with its columns as properties", async () => {
    const plan = await planImport(
      [
        file(
          `E/Tasks ${other}_all.csv`,
          'Name,Status,Tags,Due Date\n"Ship, it",Doing,"work, q4","March 5, 2026"\nBook venue,To do,,\n',
          "text/csv",
        ),
        file(`E/Tasks ${other}.csv`, "Name,Status\nBook venue,To do", "text/csv"),
        file(
          `E/Tasks ${other}/Ship, it ${id}.md`,
          "# Ship, it\n\nStatus: Doing\nTags: work, q4\nDue Date: March 5, 2026\n\nNote: call first.\n",
        ),
        file(`E/Diary ${id}.md`, "# Diary\n\nStatus: tired\n"),
      ],
      { source: "notion", destination: "In", taken: [] },
    );
    expect(plan.skipped).toEqual([]);
    expect(plan.notes.map((note) => note.path)).toEqual([
      "In/Diary.md",
      "In/Tasks/Book venue.md",
      "In/Tasks/Ship, it.md",
    ]);
    const [diary, book, ship] = plan.notes.map((note) => parseDocument(note.content));
    expect(ship!.frontmatter).toEqual({
      status: "Doing",
      tags: ["work", "q4"],
      "Due Date": "2026-03-05",
    });
    expect(ship!.content.trim()).toBe("# Ship, it\n\nNote: call first.");
    expect(book!.frontmatter).toEqual({ status: "To do" });
    // Not a row of a database: its first line is only what somebody wrote.
    expect(diary!.content).toContain("Status: tired");
  });

  it("says when a database has nothing in it", async () => {
    const plan = await planImport(exportFolder, {
      source: "notion",
      destination: "Imported",
      taken: [],
    });
    expect(plan.skipped).toEqual([
      { path: `Tasks ${other}.csv`, reason: "A database with no rows." },
    ]);
  });
});

describe("planImport — Markdown files", () => {
  it("imports picked files into the chosen folder exactly as written", async () => {
    const text = "# Plan\n\n![[not obsidian]] and [link](Other%20note.md)\n";
    const plan = await planImport([file("plan.md", text), file("Other note.md", "# Other")], {
      source: "markdown",
      destination: "Projects",
      taken: [],
    });

    expect(plan.notes.map((note) => note.path)).toEqual([
      "Projects/Other note.md",
      "Projects/plan.md",
    ]);
    // Plain Markdown is not a dialect to translate: nothing is rewritten.
    expect(plan.notes[1]!.content).toBe(text);
    expect(plan.linksRewritten).toBe(0);
  });

  it("imports to the top of the repository when no folder is given", async () => {
    const plan = await planImport([file("readme.md", "# Hi")], {
      source: "markdown",
      destination: "",
      taken: [],
    });
    expect(plan.notes.map((note) => note.path)).toEqual(["readme.md"]);
  });

  it("keeps a picked folder's own structure, and the pictures beside the notes", async () => {
    const plan = await planImport(
      [
        file("notes/a.md", "# A"),
        file("notes/sub/b.md", "# B"),
        file("notes/sub/pic.png", new Uint8Array([137, 80, 78, 71]), "image/png"),
      ],
      { source: "markdown", destination: "Imported", taken: [] },
    );
    expect(plan.notes.map((note) => note.path)).toEqual(["Imported/a.md", "Imported/sub/b.md"]);
    expect(plan.assets.map((asset) => asset.path)).toEqual(["Imported/sub/pic.png"]);
  });

  it("never replaces a note already in the repository", async () => {
    const plan = await planImport([file("plan.md", "# New")], {
      source: "markdown",
      destination: "",
      taken: ["plan.md"],
    });
    expect(plan.notes[0]!.path).not.toBe("plan.md");
    expect(plan.notes[0]!.path).toMatch(/\.md$/);
  });
});

describe("planImport — what to look at before and after", () => {
  it("shows changed lines, finds links that lead nowhere, and reads the vault's folders", async () => {
    const plan = await planImport(
      [
        file("Vault/A.md", "# Alpha\n\n[[Beta]] [[Gone]] [[old]]\n![[pic.png]]\n`[[code]]`"),
        file("Vault/Sub/B.md", "# Beta\n\n[a](../A.md) [no](nothing.md) [w](https://x.test/a.md)"),
        file("Vault/pic.png", "x", "image/png"),
        file("Vault/.obsidian/templates.json", '{"folder":"Meta/Templates"}'),
        file("Vault/.obsidian/daily-notes.json", "not json"),
      ],
      { source: "obsidian", destination: "In", taken: ["old.md"] },
    );
    expect(plan.notes[0]!.changes).toEqual({ before: ["![[pic.png]]"], after: ["![](./pic.png)"] });
    expect(plan.notes[1]!.changes).toBeUndefined();
    expect(plan.broken).toEqual([
      { path: "In/A.md", target: "Gone" },
      { path: "In/Sub/B.md", target: "nothing.md" },
    ]);
    expect(plan.places).toEqual({ templates: "In/Meta/Templates" });
  });
});

describe("planImport limits", () => {
  it("skips a note or attachment too large to commit", async () => {
    const big = new Uint8Array(3 * 1024 * 1024 + 1);
    const plan = await planImport(
      [file("v/huge.md", big), file("v/huge.png", big, "image/png"), file("v/ok.md", "# Ok")],
      { source: "obsidian", destination: "In", taken: [] },
    );
    expect(plan.notes.map((note) => note.path)).toEqual(["In/ok.md"]);
    expect(plan.skipped.map((entry) => entry.path)).toEqual(["huge.md", "huge.png"]);
  });

  it("works on files picked without a containing folder", async () => {
    const plan = await planImport([file("one.md", "# One")], {
      source: "obsidian",
      destination: "In",
      taken: [],
    });
    expect(plan.notes.map((note) => note.path)).toEqual(["In/one.md"]);
  });
});

describe("planImport — boards, text files and names", () => {
  it("points a board's cards at where the notes landed", async () => {
    const card = (path: string) => ({
      id: path,
      type: "file",
      file: path,
      x: 0,
      y: 0,
      width: 9,
      height: 9,
    });
    const plan = await planImport(
      [
        file("V/Ideas/a.md", "# A"),
        file(
          "V/Map.canvas",
          JSON.stringify({ nodes: [card("Ideas/a.md"), card("gone.md")], edges: [] }),
        ),
        file("V/Bad.canvas", "nope"),
      ],
      { source: "obsidian", destination: "In", taken: [] },
    );
    const board = plan.notes.find((note) => note.path === "In/Map.canvas")!;
    expect(JSON.parse(board.content).nodes.map((node: { file: string }) => node.file)).toEqual([
      "In/Ideas/a.md",
      "gone.md",
    ]);
    expect(plan.skipped.map((entry) => entry.path)).toEqual(["Bad.canvas"]);
  });

  it("keeps the heading or block an embed named, and links a PDF", async () => {
    const plan = await planImport(
      [
        file("V/a.md", "![[b#Part|see]] ![[b#^x1]] ![[paper.pdf#page=3]]"),
        file("V/b.md", "# B"),
        file("V/paper.pdf", new Uint8Array([37]), "application/pdf"),
      ],
      { source: "obsidian", destination: "", taken: [] },
    );
    expect(plan.notes[0]!.content).toBe("[[b#Part|see]] [[b#^x1]] [paper.pdf](./paper.pdf#page=3)");
  });

  it("brings in .txt files, and changes only names no computer would accept", async () => {
    const plan = await planImport(
      [file("con.md", "x"), file("todo.txt", "milk"), file(`${"é".repeat(300)}.md`, "x")],
      { source: "markdown", destination: "", taken: [] },
    );
    const paths = plan.notes.map((note) => note.path);
    expect(paths).toContain("con-note.md");
    expect(paths).toContain("todo.md");
    for (const path of paths) expect(new TextEncoder().encode(path).length).toBeLessThan(200);
  });
});
