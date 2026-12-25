import type { NoteFrontmatter } from "@forkleaf/types";
import {
  basename,
  createLinkResolver,
  dirname,
  extname,
  isCanvasPath,
  maskCode,
  normalizePath,
  parseCanvas,
  parseDocument,
  relativeFromNote,
  safeSegment,
  serializeCanvas,
  serializeDocument,
  uniquePath,
  wikilinkTargets,
  type LinkCandidate,
} from "@forkleaf/markdown-engine";
import { MAX_COMMITTABLE_BYTES, servableTypeFor } from "@/lib/media";
import { parseCsv } from "@/lib/csv";

/**
 * Bringing notes in from this computer: plain Markdown files, an Obsidian
 * vault, or a Notion export.
 *
 * Plain Markdown is the simple case and the common one — a few `.md` files,
 * or a folder of them, from a laptop. They come across exactly as written:
 * folders kept, nothing rewritten, pictures beside them copied too.
 *
 * Both export plain markdown already, which is most of the work. What differs
 * is the dialect around it:
 *
 *   - **Obsidian** keeps a vault as folders of `.md` files, embeds pictures
 *     with `![[picture.png]]` found by filename anywhere in the vault, and
 *     keeps its own settings in `.obsidian/`. The notes and folders come across
 *     unchanged; embeds become ordinary markdown images pointing at where the
 *     picture landed, so they render here and on github.com.
 *   - **Notion** appends a 32-character id to every page and folder name, and
 *     links pages with URL-encoded relative paths that carry those ids. The
 *     ids are removed, and every link is rewritten to the cleaned path so it
 *     still finds its page. A database comes out as a CSV with a page per row;
 *     its columns become properties, so Table and Board show it as before.
 *
 * Boards (`.canvas`) come across with their cards pointing at where the notes
 * landed, and a `.txt` file or a Word document becomes a note.
 *
 * Nothing is written here. The plan is read, shown, and only imported when the
 * person says so.
 */

export type ImportSource = "markdown" | "obsidian" | "notion";

/** Where a Word document's pictures go: a folder beside its note. */
const picturesFolder = (path: string) => `${path.replace(WORD, "")}-pictures`;

export interface ImportInput {
  /** The file's path inside the folder that was picked, e.g. `Vault/Ideas/one.md`. */
  path: string;
  file: File;
  /** Its links were written by us, so they are kept pointing at what landed. */
  converted?: boolean;
}

export interface PlannedNote {
  from: string;
  path: string;
  content: string;
  /** The lines that will not come across as they were, and what they become. */
  changes?: { before: string[]; after: string[] };
}

export interface PlannedAsset {
  from: string;
  path: string;
  file: File;
}

export interface ImportPlan {
  notes: PlannedNote[];
  assets: PlannedAsset[];
  skipped: { path: string; reason: string }[];
  /** Links and embeds that were changed to point at where things landed. */
  linksRewritten: number;
  /** Links that lead to nothing that is coming, or that is already here. */
  broken: { path: string; target: string }[];
  /** Where the vault's own settings keep its templates and daily notes. */
  places: { templates?: string; journal?: string };
}

/** The lines two versions of a note do not share. */
function changedLines(before: string, after: string): PlannedNote["changes"] {
  if (before === after) return undefined;
  const [old, now] = [before, after].map((text) => text.replace(/\r\n/g, "\n").split("\n"));
  const [had, has] = [new Set(old), new Set(now)];
  const changes = {
    before: old!.filter((line) => line.trim() && !has.has(line)),
    after: now!.filter((line) => line.trim() && !had.has(line)),
  };
  return changes.before.length + changes.after.length > 0 ? changes : undefined;
}

/** Every link in the planned notes that nothing answers to. */
function brokenLinks(
  notes: readonly PlannedNote[],
  files: ReadonlySet<string>,
): ImportPlan["broken"] {
  const known = new Map<string, LinkCandidate>();
  for (const path of files) {
    if (MARKDOWN.test(path)) known.set(path, { path, title: basename(path).replace(MARKDOWN, "") });
  }
  const written = notes.filter((note) => !isCanvasPath(note.path));
  const bodies = new Map<string, string>();
  for (const note of written) {
    const { content, frontmatter } = parseDocument(note.content);
    bodies.set(note.path, maskCode(content));
    const { aliases, title } = frontmatter;
    known.set(note.path, {
      path: note.path,
      title:
        (typeof title === "string" && title) ||
        (/^#\s+(.+)$/m.exec(content)?.[1] ?? basename(note.path).replace(MARKDOWN, "")),
      ...(Array.isArray(aliases) ? { aliases: aliases.map(String) } : {}),
    });
  }
  const find = createLinkResolver([...known.values()]);
  const names = new Set([...files].map((path) => basename(path).toLowerCase()));

  return written.flatMap((note) => {
    const body = bodies.get(note.path)!;
    const missing = new Set<string>();
    for (const target of wikilinkTargets(body)) {
      if (!find(target) && !names.has(basename(target).toLowerCase())) missing.add(target);
    }
    for (const match of body.matchAll(/\]\(<?([^)\s>]+)/g)) {
      const target = safeDecode(match[1]!.split(/[#?]/)[0]!);
      if (!target || /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(target)) continue;
      const path = normalizePath(`${dirname(note.path)}/${target}`);
      if (!files.has(path) && !files.has(`${path}.md`)) missing.add(target);
    }
    return [...missing].map((target) => ({ path: note.path, target }));
  });
}

/** Where an Obsidian vault says its templates and daily notes are kept. */
async function vaultPlaces(
  inputs: readonly ImportInput[],
  destination: string,
): Promise<ImportPlan["places"]> {
  const folder = async (name: string) => {
    const settings = inputs.find((input) => input.path === `.obsidian/${name}.json`);
    try {
      const chosen = settings && (JSON.parse(await settings.file.text()) as { folder?: unknown });
      if (!chosen || typeof chosen.folder !== "string" || !chosen.folder.trim()) return undefined;
      const safe = normalizePath(chosen.folder).split("/").map(safeSegment).join("/");
      return normalizePath(`${destination}/${safe}`);
    } catch {
      return undefined; // Settings that do not read are settings nobody made.
    }
  };
  const [templates, journal] = await Promise.all([folder("templates"), folder("daily-notes")]);
  return { ...(templates ? { templates } : {}), ...(journal ? { journal } : {}) };
}

export const MAX_IMPORTED_NOTES = 2000;

const MARKDOWN = /\.(?:mdx?|markdown)$/i;
const TEXT = /\.txt$/i;
const CSV = /\.csv$/i;
const WORD = /\.docx$/i;
/** Most of a Word document is its pictures, so it may be larger than a note. */
const MAX_WORD_BYTES = 40 * 1024 * 1024;
const NOTION_ID = /\s+[0-9a-f]{32}$/i;
const SKIPPED_FOLDERS = new Set([".obsidian", ".trash", ".git", "node_modules"]);

/** A Notion page or folder name without the id Notion appends to it. */
export function cleanNotionSegment(segment: string): string {
  const extension = extname(segment);
  const stem = extension ? segment.slice(0, -extension.length) : segment;
  const cleaned = stem.replace(NOTION_ID, "").trim();
  return `${cleaned || stem}${extension}`;
}

/** The property a Notion column becomes: the names ForkLeaf itself uses, where it has them. */
function propertyName(column: string): string {
  const lower = column.trim().toLowerCase();
  return ["status", "tags", "date", "due", "created", "aliases"].includes(lower)
    ? lower
    : column.trim();
}

/** A cell as a property: dates as `2026-03-05`, tags as a list. */
function propertyValue(name: string, cell: string): string | string[] {
  const text = cell.trim();
  if (name === "tags" || name === "aliases") {
    return text
      .split(",")
      .map((each) => each.trim())
      .filter(Boolean);
  }
  const date = /^([A-Z][a-z]+ \d{1,2}, \d{4})(?: \d{1,2}:\d{2}(?: [AP]M)?)?$/.exec(text);
  const parsed = date ? new Date(`${date[1]} 12:00 UTC`) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : text;
}

/**
 * The property lines Notion prints under a page's title, as properties.
 *
 * Only lines naming a column of the page's own database count, so a page that
 * happens to open with "Note: bring a coat" keeps its first line.
 */
function liftProperties(
  raw: string,
  columns: ReadonlySet<string>,
): { content: string; found: NoteFrontmatter } {
  const found: NoteFrontmatter = {};
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  let at = 0;
  while (lines[at]?.trim() === "") at += 1;
  if (!/^#\s/.test(lines[at] ?? "")) return { content: raw, found };
  at += 1;
  while (lines[at]?.trim() === "") at += 1;
  const start = at;
  for (; at < lines.length; at += 1) {
    const colon = lines[at]!.indexOf(":");
    const column = lines[at]!.slice(0, Math.max(colon, 0)).trim();
    if (colon < 1 || !columns.has(column)) break;
    const value = lines[at]!.slice(colon + 1).trim();
    const name = propertyName(column);
    if (value) found[name] = propertyValue(name, value);
  }
  if (at === start) return { content: raw, found };
  while (lines[at]?.trim() === "") at += 1;
  return { content: [...lines.slice(0, start), ...lines.slice(at)].join("\n"), found };
}

/** Markdown-safe form of a relative path: spaces and parentheses escaped. */
const linkTarget = (path: string) =>
  path.replace(/[ ()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);

/** Obsidian's `|400` or `|400x300` is a width, which the preview reads as one. */
const sizedLabel = (alias: string) => (/^\d+(?:x\d+)?$/.test(alias) ? `|${alias}` : alias);

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** The picked folder's own name is the first segment of every path; drop it. */
function withoutPickedFolder(inputs: readonly ImportInput[]): ImportInput[] {
  const firstSegments = new Set(inputs.map((input) => normalizePath(input.path).split("/")[0]));
  const shared =
    firstSegments.size === 1 && inputs.every((input) => normalizePath(input.path).includes("/"));
  return inputs.map((input) => {
    const path = normalizePath(input.path);
    return { ...input, path: shared ? path.split("/").slice(1).join("/") : path };
  });
}

/** A plan is made again for every change of folder; the reading is done once. */
const converted = new WeakMap<File, ImportInput[] | string>();

/** Word documents as the note and the pictures they hold; the rest untouched. */
async function readWordDocuments(
  inputs: readonly ImportInput[],
  skipped: ImportPlan["skipped"],
): Promise<ImportInput[]> {
  const out: ImportInput[] = [];
  for (const input of inputs) {
    const name = basename(input.path);
    if (!WORD.test(input.path) || name.startsWith(".")) {
      out.push(input);
      continue;
    }
    // What Word leaves beside a document while it is open. Not a document.
    if (name.startsWith("~$")) continue;
    let read = converted.get(input.file);
    if (!read) {
      read = await readWordDocument(input).catch((error: unknown) =>
        error instanceof Error ? error.message : "This Word document could not be read.",
      );
      converted.set(input.file, read);
    }
    if (typeof read === "string") skipped.push({ path: input.path, reason: read });
    else out.push(...read);
  }
  return out;
}

async function readWordDocument(input: ImportInput): Promise<ImportInput[]> {
  if (input.file.size > MAX_WORD_BYTES) {
    throw new Error("Larger than 40 MB, which is too much to read here.");
  }
  const { fromDocx } = await import("@forkleaf/exporter");
  const folder = picturesFolder(input.path);
  const { markdown, pictures } = await fromDocx(
    await input.file.arrayBuffer(),
    `${linkTarget(basename(folder))}/`,
  );
  return [
    {
      path: input.path.replace(WORD, ".md"),
      file: new File([markdown], `${basename(folder)}.md`, { type: "text/markdown" }),
      converted: true,
    },
    ...pictures.map((picture) => ({
      path: `${folder}/${picture.name}`,
      file: new File([picture.data as BlobPart], picture.name),
    })),
  ];
}

export async function planImport(
  rawInputs: readonly ImportInput[],
  options: {
    source: ImportSource;
    /** Folder in this notebook the import goes into, e.g. `Imported/Obsidian`. */
    destination: string;
    /** Every path already in the notebook, so nothing is overwritten. */
    taken: Iterable<string>;
  },
): Promise<ImportPlan> {
  const destination = normalizePath(options.destination);
  const taken = new Set(options.taken);
  const skipped: ImportPlan["skipped"] = [];
  const noteInputs: ImportInput[] = [];
  const assetInputs: ImportInput[] = [];
  const tables: ImportInput[] = [];

  const inputs = withoutPickedFolder(rawInputs);
  for (const input of await readWordDocuments(inputs, skipped)) {
    const segments = input.path.split("/");
    if (segments.some((segment) => SKIPPED_FOLDERS.has(segment) || segment.startsWith("."))) {
      continue; // Settings, trash and hidden files are not part of the notebook.
    }
    if (MARKDOWN.test(input.path) || TEXT.test(input.path) || isCanvasPath(input.path)) {
      if (input.file.size > MAX_COMMITTABLE_BYTES) {
        skipped.push({
          path: input.path,
          reason: "Larger than 3 MB, which is more than one commit carries.",
        });
      } else if (noteInputs.length >= MAX_IMPORTED_NOTES) {
        skipped.push({
          path: input.path,
          reason: `Only ${MAX_IMPORTED_NOTES} notes are imported at once.`,
        });
      } else {
        noteInputs.push(input);
      }
    } else if (CSV.test(input.path) && options.source === "notion") {
      tables.push(input);
    } else if (servableTypeFor(input.path)) {
      if (input.file.size > MAX_COMMITTABLE_BYTES) {
        skipped.push({
          path: input.path,
          reason: "Larger than 3 MB, which is more than one commit carries.",
        });
      } else {
        assetInputs.push(input);
      }
    } else {
      skipped.push({
        path: input.path,
        reason: "Not a note, and not a picture, PDF or recording ForkLeaf can keep.",
      });
    }
  }

  // Where each file lands, decided for everything before any content is read,
  // so links can be pointed at files that come later in the list.
  const landed = new Map<string, string>();
  const place = (from: string) => {
    const renamed =
      options.source === "notion" ? from.split("/").map(cleanNotionSegment).join("/") : from;
    // Folders keep their names even when one cannot exist on Windows; only
    // what would stop the whole notebook being cloned is changed.
    const safe = renamed.split("/").map(safeSegment).join("/").replace(TEXT, ".md");
    const target = uniquePath(normalizePath(`${destination}/${safe}`), taken);
    taken.add(target);
    landed.set(from, target);
    return target;
  };
  const assets = assetInputs.map((input) => ({
    from: input.path,
    path: place(input.path),
    file: input.file,
  }));
  const planned = noteInputs.map((input) => ({ input, path: place(input.path) }));

  // Obsidian finds an embedded file by its name, wherever it is in the vault.
  const assetsByName = new Map<string, string>();
  for (const asset of assets) {
    const name = basename(asset.from).toLowerCase();
    if (!assetsByName.has(name)) assetsByName.set(name, asset.path);
  }

  let linksRewritten = 0;
  const notes: PlannedNote[] = [];

  // Notion's databases: the table beside a folder of its rows, one page each.
  // It writes the visible view and, in `_all`, every row; the fuller one wins.
  const databases = new Map<string, { columns: string[]; rows: string[][] }>();
  for (const table of [...tables].sort((a, b) => a.path.length - b.path.length)) {
    const [columns, ...rows] = parseCsv(await table.file.text());
    if (!columns || rows.length === 0) {
      skipped.push({ path: table.path, reason: "A database with no rows." });
      continue;
    }
    const folder = table.path
      .replace(CSV, "")
      .replace(/_all$/, "")
      .split("/")
      .map(cleanNotionSegment)
      .join("/");
    databases.set(folder, { columns: columns.map((column) => column.trim()), rows });
  }
  const databaseOf = (from: string) =>
    databases.get(dirname(from).split("/").map(cleanNotionSegment).join("/"));
  const rowsWithPages = new Set<string>();

  for (const { input, path } of planned) {
    const original = await input.file.text();
    let content = original;

    if (isCanvasPath(input.path)) {
      const { canvas, problem } = parseCanvas(content);
      if (problem) {
        skipped.push({ path: input.path, reason: problem });
        continue;
      }
      const nodes = canvas.nodes.map((node) => {
        const target = node.type === "file" ? landed.get(normalizePath(node.file)) : undefined;
        if (!target || node.type !== "file" || target === node.file) return node;
        linksRewritten += 1;
        return { ...node, file: target };
      });
      notes.push({ from: input.path, path, content: serializeCanvas({ ...canvas, nodes }) });
      continue;
    }

    if (options.source === "obsidian") {
      content = content.replace(
        /!\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g,
        (whole, target: string, part = "", alias?: string) => {
          const name = basename(target.trim()).toLowerCase();
          const asset = assetsByName.get(name) ?? assetsByName.get(`${name}.png`);
          if (asset) {
            linksRewritten += 1;
            const href = linkTarget(relativeFromNote(path, asset));
            // A PDF is opened, not drawn: as a picture it is a broken one.
            if (/\.pdf$/i.test(asset)) {
              return `[${alias?.trim() || basename(target.trim())}](${href}${part})`;
            }
            return `![${alias?.trim() ? sizedLabel(alias.trim()) : ""}](${href})`;
          }
          if (!extname(target.trim()) || MARKDOWN.test(target.trim())) {
            // A note embedded in another becomes a link to it; ForkLeaf does not transclude.
            linksRewritten += 1;
            return `[[${target.trim()}${part.trim()}${alias ? `|${alias.trim()}` : ""}]]`;
          }
          return whole;
        },
      );
    } else if (options.source === "notion" || input.converted) {
      content = content.replace(
        /(!?)\[([^\]]*)\]\(([^)\s]+)\)/g,
        (whole, bang: string, label: string, href: string) => {
          if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith("#") || href.startsWith("/"))
            return whole;
          const [target, anchor] = href.split("#") as [string, string | undefined];
          const resolved = normalizePath(`${dirname(input.path)}/${safeDecode(target)}`);
          const destinationPath = landed.get(resolved);
          if (!destinationPath) return whole;
          linksRewritten += 1;
          const relative = linkTarget(relativeFromNote(path, destinationPath));
          return `${bang}[${label}](${relative}${anchor ? `#${anchor}` : ""})`;
        },
      );
    }

    const database = options.source === "notion" ? databaseOf(input.path) : undefined;
    if (database) {
      const { content: body, found } = liftProperties(content, new Set(database.columns));
      const title = cleanNotionSegment(basename(input.path)).replace(MARKDOWN, "");
      rowsWithPages.add(`${dirname(path)}/${title.toLowerCase()}`);
      const parsed = parseDocument(body);
      content = serializeDocument(parsed.content, { ...parsed.frontmatter, ...found });
    }

    const changes = changedLines(original, content);
    notes.push({ from: input.path, path, content, ...(changes ? { changes } : {}) });
  }

  // A row with nothing written on its page still holds what its columns say.
  for (const [folder, { columns, rows }] of databases) {
    for (const row of rows) {
      const title = row[0]?.trim();
      if (!title) continue;
      const name = safeSegment(
        title
          .replace(/[\\/:*?"<>|#^[\]]/g, " ")
          .replace(/\s+/g, " ")
          .trim(),
      );
      const wanted = normalizePath(`${destination}/${folder}/${name || "Untitled"}.md`);
      if (rowsWithPages.has(`${dirname(wanted)}/${name.toLowerCase()}`)) continue;
      if (notes.length >= MAX_IMPORTED_NOTES) {
        skipped.push({
          path: `${folder}/${title}`,
          reason: `Only ${MAX_IMPORTED_NOTES} notes are imported at once.`,
        });
        continue;
      }
      const properties: NoteFrontmatter = {};
      columns.slice(1).forEach((column, index) => {
        const cell = row[index + 1]?.trim();
        const key = propertyName(column);
        if (cell && key) properties[key] = propertyValue(key, cell);
      });
      const path = uniquePath(wanted, taken);
      taken.add(path);
      notes.push({
        from: `${folder}/${title}`,
        path,
        content: serializeDocument(`# ${title}\n`, properties),
      });
    }
  }

  const inOrder = <T extends { path: string }>(items: T[]) =>
    items.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));
  inOrder(notes);
  inOrder(assets);

  const files = new Set([...taken, ...notes.map((note) => note.path)]);
  return {
    notes,
    assets,
    skipped,
    linksRewritten,
    broken: brokenLinks(notes, files),
    places: options.source === "obsidian" ? await vaultPlaces(inputs, destination) : {},
  };
}
