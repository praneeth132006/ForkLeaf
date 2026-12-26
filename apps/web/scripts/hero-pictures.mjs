/**
 * Photographs the real editor for the home page, and for the README.
 *
 *   PLAYWRIGHT=/path/to/playwright/index.mjs node scripts/hero-pictures.mjs [slide …]
 *   README=1 PLAYWRIGHT=… node scripts/hero-pictures.mjs [picture …]
 *
 * The pictures at the top of the home page are the running app, not drawings of
 * it, so run this again after changing how the editor looks. It needs a dev
 * server (APP, by default http://localhost:3001) and Playwright, which this
 * repository does not install.
 *
 * The notebook and the account in it are made up. Nothing reaches GitHub: every
 * request the editor makes for a repository is answered here.
 */
import { mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Next brings its own copy, for resizing pictures.
const fromHere = createRequire(import.meta.url);
const sharp = createRequire(fromHere.resolve("next/package.json"))("sharp");
const { chromium } = await import(process.env.PLAYWRIGHT ?? "playwright");
const APP = process.env.APP ?? "http://localhost:3001";
const README = Boolean(process.env.README);
const OUT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  README ? "../../../docs/assets" : "../public/hero",
);

const FACE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#e58a66"/><circle cx="20" cy="16" r="7" fill="#fff3ea"/><path d="M6 40a14 14 0 0 1 28 0Z" fill="#fff3ea"/></svg>`;
const USER = {
  login: "maya-fieldnotes",
  name: "Maya",
  avatarUrl: `data:image/svg+xml,${encodeURIComponent(FACE)}`,
  id: 1,
};
const REPO = { owner: USER.login, repo: "notebook", branch: "main", directory: "" };
const WORKSPACE = {
  id: `${REPO.owner}/${REPO.repo}@main:`,
  name: "notebook",
  repo: REPO,
  isDefault: true,
  isLocal: false,
  ownerId: USER.id,
  createdAt: "2026-09-01T09:00:00.000Z",
};

const ESSAY = `# Quiet streets make better cities

This essay argues that cities should close more streets to through traffic.

Because slower streets are safer, more people choose to walk. A survey of 40 streets found that walking rose by 31% in the first year.

Because shops gain passing trade, closures pay for themselves. According to the council's sales data, takings rose on 9 of the 12 trial streets.

Because everybody prefers a quiet street, closures are popular.

However, critics say the traffic only moves to the next road.
`;

const FILES = {
  "Essays/quiet-streets.md": ESSAY,
  "Essays/what-makes-a-place.md":
    "# What makes a place\n\nA place is somewhere people choose to stay. See [[street-trial]].\n",
  "Research/street-trial.md":
    "# Street trial\n\nThe trial on Mill Road started in 2023 with twelve streets.\n\nFeeds [[quiet-streets]], and uses [[interviews]] and [[traffic-counts]].\n",
  "Research/interviews.md":
    "# Interviews\n\nShop owners said the trial was good for business.\n\nPart of [[street-trial]].\n",
  "Research/traffic-counts.md":
    "# Traffic counts\n\nTraffic on Mill Road increased after the trial closed.\n\nPart of [[street-trial]]. Method in [[counting-method]].\n",
  "Research/counting-method.md":
    "# Counting method\n\nTwo people, one hour, the same corner every week.\n",
  "Projects/council-talk.md":
    "# Council talk\n\nThe trial on Mill Road started in 2024 with twelve streets.\n\nTraffic on Mill Road decreased after the trial closed.\n\nBuilt from [[street-trial]].\n",
  "Projects/app-sign-in.md": `# How signing in works

The code is sent once and lasts ten minutes.

\`\`\`mermaid
flowchart LR
  A[Open the app] --> B{Signed in?}
  B -->|Yes| C[Your notes]
  B -->|No| D[Get a code by email]
  D --> E{Code right?}
  E -->|Yes| C
  E -->|No| D
\`\`\`

Who talks to whom, step by step:

\`\`\`mermaid
sequenceDiagram
  You->>App: Your email
  App->>Mailbox: A code
  Mailbox-->>You: Read it
  You->>App: Type it in
\`\`\`
`,
  "Study/cell-biology.md": `# Cell biology

## Mitochondria

What does a mitochondrion make? :: ATP, the energy the cell runs on

Where does glycolysis happen? :: In the cytoplasm

## Membranes

What is osmosis? :: Water moving across a membrane towards the higher solute concentration

What does the sodium pump move? :: Three sodium ions out and two potassium ions in

## Ribosomes

What do ribosomes build? :: Proteins
`,
  "Research/on-street-life.md":
    "# On street life\n\nThe paper follows one street for a year after it closed to cars.\n\n## What to use\n\n",
  "reading-list.md": "# Reading list\n\n- [ ] The death and life of great cities\n",
};

// Shown at half the width of a page there, so with more in the note to see.
if (README) {
  FILES["Research/street-trial.md"] = `# Street trial

The trial on **Mill Road** started in 2023 with *twelve* streets.

## What we count

- [x] People walking, every Tuesday
- [x] Cars on the next road
- [ ] Shop takings, from the council

| Street    | Before | After |
| --------- | -----: | ----: |
| Mill Road |    410 |   537 |
| Park Lane |    265 |   349 |

> A street is quiet when you can hear a conversation across it.
`;
  FILES["Projects/council-talk.md"] = `# Council talk

Open with [[interviews]], because people remember people. Then the numbers in [[traffic-counts]], and end on [[quiet-streets]].

## Still to write

The answer to [[what about deliveries]] is not written yet.
`;
  FILES["Research/interviews.md"] =
    "# Interviews\n\nThe baker's story is the way into the [[council-talk]].\n";
  FILES["reading-list.md"] =
    "# Reading list\n\nFinish the chapter on corners before the [[council-talk]].\n";
  FILES["Projects/app-sign-in.md"] = `# How signing in works

\`\`\`mermaid
flowchart TD
  A[Open the app] --> B{Signed in?}
  B -->|Yes| C[Your notes]
  B -->|No| D[Get a code]
  D --> E[Type it in]
\`\`\`
`;
}

/** A paper to read, set by the browser itself. Made up, like the rest. */
const PAPER = "Research/street-life.pdf";
const PAPER_PAGE = `<style>
  body { font: 15px/1.6 Georgia, serif; margin: 0; color: #1a1a1a }
  h1 { font-size: 27px; line-height: 1.2; margin: 0 0 6px } h2 { font-size: 17px; margin: 22px 0 6px }
  p { margin: 0 0 12px } .by { color: #666 }
</style>
<h1>A year on a quiet street</h1>
<p class="by">Notes from one road, before and after the cars left</p>
<h2>1. What we saw</h2>
<p>The first thing a quiet street changes is how long people stay. Doors open, chairs come out,
and a walk to the shop takes twice as long because there is somebody to talk to.</p>
<p>Strangers become neighbours when they have a reason to stop.</p>
<p>By the end of the first summer the road had a book swap, two shared gardens and a table
that nobody remembers putting there.</p>
<h2>2. What the shops said</h2>
<p>Most owners expected to lose trade. Instead they lost parking and gained passers-by, who
bought less at a time and came back more often.</p>
<h2>3. What did not work</h2>
<p>Deliveries were the hard part. Early vans woke the street, and late ones met the children
coming home from school.</p>`;

const sha = (text) => createHash("sha1").update(text).digest("hex");
const REVISIONS = [
  ["2026-12-21T09:20:00Z", "Answer the critics", ESSAY],
  ["2026-11-30T17:05:00Z", "Add the shop figures", ESSAY.split("\n\nBecause everybody")[0] + "\n"],
  ["2026-10-12T08:40:00Z", "Add the walking survey", ESSAY.split("\n\nBecause shops")[0] + "\n"],
  ["2026-09-03T19:10:00Z", "First draft", ESSAY.split("\n\nBecause slower")[0] + "\n"],
].map(([date, message, content]) => ({
  content,
  sha: sha(date + message),
  message,
  authorName: USER.name,
  authorLogin: USER.login,
  avatarUrl: null,
  date,
  byForkLeaf: true,
}));

function packed(paths) {
  const dirs = [...new Set(paths.filter((p) => p.includes("/")).map((p) => path.dirname(p)))];
  const sorted = [
    ...dirs.sort().flatMap((dir) => paths.filter((p) => path.dirname(p) === dir).sort()),
    ...paths.filter((p) => !p.includes("/")),
  ];
  return {
    dirs,
    in: sorted.map((p) => (p.includes("/") ? dirs.indexOf(path.dirname(p)) : -1)),
    names: sorted.map((p) => path.basename(p)),
    shas: sorted.map((p) => sha(FILES[p] ?? p)),
    sizes: sorted.map((p) => FILES[p]?.length ?? 40_000),
  };
}

/** A diagram that runs across a screen runs down a phone. */
const textOf = (file, size) =>
  size === "phone" ? FILES[file]?.replace("flowchart LR", "flowchart TD") : FILES[file];

function answer(url, request, size) {
  const at = url.searchParams;
  switch (url.pathname) {
    case "/api/session":
      return { mode: "github", user: USER, githubAvailable: true, scopes: ["repo"] };
    case "/api/gh/tree":
      return { version: "1", packed: packed([...Object.keys(FILES), PAPER]) };
    case "/api/gh/file": {
      const content = textOf(at.get("path"), size);
      return { file: content === undefined ? null : { content, sha: sha(content) } };
    }
    case "/api/gh/notes": {
      const wanted = new Set(request.postDataJSON().shas);
      return {
        texts: Object.fromEntries(
          Object.keys(FILES)
            .filter((file) => wanted.has(sha(FILES[file])))
            .map((file) => [sha(FILES[file]), textOf(file, size)]),
        ),
      };
    }
    case "/api/gh/history": {
      if (at.get("files")) {
        return {
          files: [{ path: "Research/street-trial.md", status: "modified", previousPath: null }],
          truncated: false,
        };
      }
      const one = REVISIONS.find((revision) => revision.sha === at.get("sha"));
      if (one) return { content: one.content };
      return {
        // Without what each one held, as the app's own list comes.
        commits: REVISIONS.map((revision) => ({ ...revision, content: undefined })),
      };
    }
    case "/api/gh/commit":
      return {
        sha: sha("commit"),
        squashed: false,
        blobShas: Object.fromEntries(
          (request.postDataJSON().changes ?? []).map((change) => [
            change.path,
            sha(change.content ?? ""),
          ]),
        ),
      };
    default:
      return null;
  }
}

const command = async (page, label) => {
  await page.keyboard.press("Meta+k");
  await page.getByRole("combobox").last().fill(label);
  await page.waitForTimeout(500);
  await page.getByRole("option", { name: label }).first().click();
};

/** Puts the board just added to the note in the middle of the picture, all of it in view. */
const showBoard = async (page) => {
  const board = page.locator(".ProseMirror [data-node-view-wrapper]").last();
  await board.getByRole("button", { name: "Map", exact: true }).click();
  await page.waitForTimeout(400);
  await board.getByRole("button", { name: "Fit", exact: true }).click();
  await page.locator(".ProseMirror h1").click();
  await board.evaluate((element) => {
    // A little past the end, so the line above is not half under the toolbar.
    element.style.scrollMarginBottom = "40px";
    element.scrollIntoView({ block: "end" });
    element.style.scrollMarginBottom = "";
  });
  // Until the note has been "pushed", and the bar at the bottom says so.
  await page
    .getByText("All changes saved")
    .first()
    .waitFor({ timeout: 20_000 })
    .catch(() => {});
};

/** Selects a passage of the paper as a mouse would, from one piece of a line to another. */
const pick = async (page, from, to) => {
  const start = await page.getByText(from).first().boundingBox();
  const end = await page.getByText(to).first().boundingBox();
  await page.mouse.move(start.x + 1, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + end.width - 1, end.y + end.height / 2, { steps: 8 });
  await page.mouse.up();
};

/** Each slide: the note it opens, and what is pressed before the picture. */
const SLIDES = {
  argument: {
    note: "Essays/quiet-streets.md",
    act: async (page, size) => {
      await command(page, "Map the argument");
      await page.waitForTimeout(800);
      const board = page.locator(".ProseMirror [data-node-view-wrapper]").last();
      // Five columns of cards are too small to read in the width of a note, and
      // on a phone in any width: there it is read as a list.
      await board.getByRole("button", { name: "Full window" }).click();
      const view = size === "phone" ? "List" : "Map";
      await page.getByRole("button", { name: view, exact: true }).last().click();
      await page.waitForTimeout(600);
      if (view === "Map") {
        await page.getByRole("button", { name: "Fit", exact: true }).last().click();
      }
      // The line that says what was mapped, gone by itself in a few seconds.
      await page.waitForTimeout(5000);
    },
  },
  map: {
    note: "Research/street-trial.md",
    act: async (page) => {
      await page.locator(".ProseMirror h1").click();
      await page.keyboard.press("Meta+ArrowDown");
      await page.keyboard.press("Enter");
      await page.keyboard.type("/map this note", { delay: 40 });
      await page.waitForTimeout(500);
      await page.keyboard.press("Enter");
      await page.waitForTimeout(800);
      await showBoard(page);
      await page.getByRole("button", { name: "Zoom in" }).last().click();
    },
  },
  diagram: { note: "Projects/app-sign-in.md", act: async () => {} },
  blame: {
    note: "Essays/quiet-streets.md",
    act: async (page) => {
      await command(page, "See when each paragraph was written");
      await page.getByRole("button", { name: /^Lines 5 / }).hover();
    },
  },
  contradictions: {
    note: "Projects/council-talk.md",
    act: (page) => command(page, "Find contradictions in my notes"),
  },
  read: {
    note: "Research/on-street-life.md",
    act: async (page, size) => {
      const paper = page.getByText("street-life.pdf", { exact: true }).last();
      if (size === "phone") {
        // No room beside the note there: a paper takes the window.
        await page.getByRole("button", { name: "Notes and folders" }).click();
        await page.waitForTimeout(500);
        await paper.click();
        await page.getByText("The first thing a quiet street").waitFor({ timeout: 20_000 });
        // The contents lie over most of the page; the strip beside them closes them.
        await page
          .getByRole("button", { name: "Close panel" })
          .first()
          .click({ position: { x: SIZES.phone.width - 40, y: 200 } });
        await page.waitForTimeout(2500);
        await pick(page, "Strangers become", "to stop.");
        return;
      }
      await paper.click({ button: "right" });
      await page.getByRole("menuitem", { name: "Open beside this note" }).click();
      await page.getByText("The first thing a quiet street").waitFor({ timeout: 20_000 });
      const edge = await page.getByRole("separator").last().boundingBox();
      await page.mouse.move(edge.x + edge.width / 2, 400);
      await page.mouse.down();
      await page.mouse.move(edge.x + 90, 400, { steps: 6 });
      await page.mouse.up();
      await page.waitForTimeout(2500);
      await pick(page, "Strangers become", "to stop.");
      await page.getByRole("button", { name: "Quote into note" }).click();
      // The line that says it was added, gone by itself in a few seconds.
      await page.waitForTimeout(6000);
      await pick(page, "gained passers-by", "came back more");
    },
  },
};

/** The pictures in the README, taken the same way. */
const README_SLIDES = {
  home: { size: "home", url: "/?home=1", act: async () => {} },
  editor: {
    note: "Research/street-trial.md",
    act: async (page) => {
      await page.getByRole("tab", { name: "Split", exact: true }).click();
    },
  },
  links: {
    size: "panel",
    note: "Projects/council-talk.md",
    act: async (page) => {
      await page.getByRole("button", { name: "Toggle document panel" }).click();
      await page.waitForTimeout(800);
      await page.getByRole("heading", { name: "Links", exact: true }).evaluate((heading) => {
        // Only the panel: `scrollIntoView` moves the window with it.
        let panel = heading.parentElement;
        while (!/auto|scroll/.test(getComputedStyle(panel).overflowY)) panel = panel.parentElement;
        panel.scrollTop +=
          heading.getBoundingClientRect().top - panel.getBoundingClientRect().top - 14;
      });
    },
  },
  diagrams: {
    note: "Projects/app-sign-in.md",
    act: async (page) => {
      await page.locator(".ProseMirror svg[id]").first().click();
      await page.getByRole("dialog").getByText("Both", { exact: true }).click();
      await page.waitForTimeout(1500);
    },
  },
};

const SIZES = {
  wide: { width: 1200, height: 750 },
  phone: { width: 390, height: 620 },
  home: { width: 1440, height: 1280 },
  readme: { width: 1040, height: 650 },
  // The panel lies over the note in anything narrower.
  panel: { width: 1240, height: 700 },
};

const asked = process.argv.slice(2);
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();
const press = await browser.newPage();
await press.setContent(PAPER_PAGE);
const paper = await press.pdf({
  format: "A5",
  margin: { top: "14mm", bottom: "14mm", left: "13mm", right: "13mm" },
});
await press.close();

async function shoot(name, theme, size) {
  const { note, url, act } = (README ? README_SLIDES : SLIDES)[name];
  const context = await browser.newContext({
    viewport: SIZES[size],
    deviceScaleFactor: 2,
    colorScheme: theme,
    reducedMotion: "reduce",
  });
  await context.addInitScript(
    ([theme]) => {
      localStorage.setItem("forkleaf:walkthrough", "done");
      localStorage.setItem("forkleaf-theme", theme);
      localStorage.setItem("forkleaf:analytics", "no");
    },
    [theme],
  );
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.setDefaultNavigationTimeout(30_000);
  if (url) {
    await page.goto(`${APP}${url}`);
    await page.waitForTimeout(4000);
    return finish(page, name, theme, size);
  }

  await context.route("**/api/**", (route) => {
    if (route.request().url().includes("/api/gh/raw")) {
      return route.fulfill({ body: paper, contentType: "application/pdf" });
    }
    const body = answer(new URL(route.request().url()), route.request(), size);
    if (process.env.DEBUG && !body) console.log("unanswered", route.request().url());
    return body
      ? route.fulfill({ json: body })
      : route.fulfill({ status: 404, json: { error: { code: "not-found", message: "" } } });
  });

  // The first visit makes the database; the notebook goes in, and the second opens it.
  await page.goto(`${APP}/editor`);
  await page.waitForFunction(async () =>
    (await indexedDB.databases()).some((database) => database.name === "forkleaf"),
  );
  await page.waitForTimeout(1500);
  await page.evaluate(async (workspace) => {
    const db = await new Promise((resolve) => {
      const open = indexedDB.open("forkleaf");
      open.onsuccess = () => resolve(open.result);
    });
    const change = db.transaction(["workspaces", "meta"], "readwrite");
    change.objectStore("workspaces").clear();
    change.objectStore("workspaces").put(workspace);
    change.objectStore("meta").put({ key: "activeWorkspace", value: workspace.id });
    change.objectStore("meta").put({ key: "notebookClaimedBy", value: workspace.ownerId });
    await new Promise((resolve) => (change.oncomplete = resolve));
    db.close();
  }, WORKSPACE);
  await page.goto(
    `${APP}/editor?ws=${encodeURIComponent(WORKSPACE.id)}&note=${encodeURIComponent(note)}`,
  );
  await page.waitForTimeout(6000);
  if (process.env.DEBUG) console.log(name, page.url());
  await act(page, size);
  await page.waitForTimeout(3000);
  return finish(page, name, theme, size);
}

async function finish(page, name, theme, size) {
  // The dev server's own badge is not part of the app.
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  const png = await page.screenshot();
  await sharp(png)
    .webp({ quality: 86 })
    .toFile(path.join(OUT, README ? `${name}-${theme}.webp` : `${name}-${size}-${theme}.webp`));
  await page.context().close();
}

const sizesOf = (name) => (README ? [README_SLIDES[name].size ?? "readme"] : ["wide", "phone"]);
const jobs = Object.keys(README ? README_SLIDES : SLIDES)
  .filter((name) => asked.length === 0 || asked.includes(name))
  .flatMap((name) =>
    ["dark", "light"].flatMap((theme) => sizesOf(name).map((size) => [name, theme, size])),
  )
  .filter(([, theme, size]) => !process.env.ONLY || process.env.ONLY === `${size}-${theme}`);

// Four at a time: more, and the dev server is what is being measured.
const failed = [];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      await shoot(...job).catch((error) => failed.push(`${job.join(" ")}: ${error.message}`));
    }
  }),
);
await browser.close();
if (failed.length) {
  console.error(failed.join("\n"));
  process.exitCode = 1;
}
