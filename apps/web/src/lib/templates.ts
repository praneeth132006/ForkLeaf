import { parseDocument, stripExtension } from "@forkleaf/markdown-engine";
import type { NoteFrontmatter } from "@forkleaf/types";

/**
 * Note templates, and the note for today.
 *
 * A template is an ordinary markdown file in `templates/`, or the folder chosen
 * in Settings — no hidden store. It is in the repository, so it syncs to every device, it
 * has history, and anybody can edit one with any tool. The placeholders are the
 * `{{date}}` spelling most note tools already share.
 *
 * Today's note is a file named for the date in `journal/`, made from
 * `templates/daily.md` when there is one.
 */

const FOLDERS = { templates: "templates", journal: "journal" };
const folderKey = (which: keyof typeof FOLDERS) => `forkleaf:folder:${which}`;

/** The folder chosen in Settings. Notebooks from other apps have their own. */
function noteFolder(which: keyof typeof FOLDERS): string {
  try {
    return window.localStorage.getItem(folderKey(which)) || FOLDERS[which];
  } catch {
    // No window on the server, or storage blocked: the usual folder.
    return FOLDERS[which];
  }
}

export function setNoteFolder(which: keyof typeof FOLDERS, folder: string): void {
  try {
    window.localStorage.setItem(folderKey(which), folder.replace(/^\/+|\/+$/g, ""));
  } catch {
    // Blocked storage: the usual folder stays.
  }
}

export const templateFolder = () => noteFolder("templates");
export const journalFolder = () => noteFolder("journal");
export const dailyTemplate = () => `${templateFolder()}/daily.md`;

export interface Template {
  path: string;
  /** The filename without its extension, which is what people call it. */
  name: string;
}

export function isTemplatePath(path: string): boolean {
  return path.startsWith(`${templateFolder()}/`);
}

export function templatesIn(paths: readonly string[]): Template[] {
  return paths
    .filter((path) => isTemplatePath(path) && /\.mdx?$/i.test(path))
    .map((path) => ({ path, name: stripExtension(path.split("/").pop() ?? path) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const pad = (value: number) => String(value).padStart(2, "0");

/** `YYYY-MM-DD` in the writer's own time zone — today is where they are. */
export function dateStamp(now: Date): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function shiftDays(now: Date, days: number): Date {
  const next = new Date(now);
  next.setDate(next.getDate() + days);
  return next;
}

export function dailyNotePath(now: Date): string {
  return `${journalFolder()}/${dateStamp(now)}.md`;
}

/**
 * Fills `{{title}}`, `{{date}}`, `{{time}}`, `{{weekday}}`, `{{yesterday}}` and
 * `{{tomorrow}}`. Anything else in braces is left exactly as written, because
 * it may be somebody's own syntax rather than a placeholder of ours.
 */
export function fillTemplate(text: string, values: { title: string; now: Date }): string {
  const { now } = values;
  const known: Record<string, string> = {
    title: values.title,
    date: dateStamp(now),
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    weekday: now.toLocaleDateString("en-US", { weekday: "long" }),
    yesterday: dateStamp(shiftDays(now, -1)),
    tomorrow: dateStamp(shiftDays(now, 1)),
  };

  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (whole, name: string) => known[name] ?? whole);
}

/** Fields the new note must own rather than inherit from the template file. */
const OWN_FIELDS = ["title", "created", "updated"];

/**
 * A new note's body and properties, from a template file's raw text.
 *
 * The template's own title and dates are dropped: they describe the template,
 * and inheriting them would give every meeting note the same creation date.
 */
export function noteFromTemplate(
  raw: string,
  values: { title: string; now: Date },
): { content: string; frontmatter: NoteFrontmatter } {
  const parsed = parseDocument(fillTemplate(raw, values));
  const frontmatter = Object.fromEntries(
    Object.entries(parsed.frontmatter).filter(([key]) => !OWN_FIELDS.includes(key)),
  );
  // A note saved as a template before it was cleaned still opens with its own
  // name and last week's ticks.
  const own = /\{\{\s*title\s*\}\}/.test(raw) ? null : parseDocument(raw).frontmatter.title;
  const content = untick(parsed.content)
    .replace(/^\n+/, "")
    .replace(/^#[ \t]+(.+)$/m, (whole, heading: string) =>
      typeof own === "string" && heading.trim() === own.trim() ? `# ${values.title}` : whole,
    );
  return { content, frontmatter };
}

/** Every box open again, and without the day it was ticked. */
function untick(content: string): string {
  return content.replace(
    /^((?:\s*>)*\s*(?:[-*+]|\d+[.)])\s+\[)[xX](\]\s.*)$/gm,
    (_, open: string, rest: string) => `${open} ${rest.replace(/\s*✅\s*\d{4}-\d{2}-\d{2}/u, "")}`,
  );
}

/**
 * A finished note as a template: its shape, without what was particular to it.
 *
 * The title becomes `{{title}}`, ticked boxes are opened, and due dates go —
 * they were that week's. Today's date, where it stands alone, fills itself in.
 */
export function templateFromNote(content: string, title: string, now: Date): string {
  const today = dateStamp(now);
  let named = false;
  return untick(content)
    .split("\n")
    .map((line) => {
      if (!named && /^#\s/.test(line)) {
        named = true;
        if (line.slice(1).trim() === title.trim()) return "# {{title}}";
      }
      return line
        .replace(/\s*(?:📅|\bdue:)\s*\d{4}-\d{2}-\d{2}/gu, "")
        .replaceAll(today, "{{date}}");
    })
    .join("\n");
}

/** Today's note when nobody has written a `templates/daily.md`. */
export function defaultDailyNote(now: Date): string {
  const long = now.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  // No empty `- [ ]` under To do: the rich editor reads a box with nothing
  // after it as a bullet whose text is "[ ]", and writes it back escaped.
  return `# ${long}\n\n## To do\n\n## Notes\n\n`;
}
