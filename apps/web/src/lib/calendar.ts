import { parseDecision } from "@forkleaf/markdown-engine";
import { writtenOn } from "@/lib/due-date";
import { formatValue, statusKey } from "@/lib/folder-views";
import { extractMeeting } from "@/lib/meeting";
import { findTasks, readableTask, type Task } from "@/lib/tasks";

/** What the notebook has on each day, and everything it says was decided. */

export interface CalendarSource {
  path: string;
  title: string;
  content: string;
  frontmatter: Record<string, unknown>;
}

export interface CalendarEntry {
  /** `YYYY-MM-DD`. */
  date: string;
  kind: "task" | "note" | "journal";
  text: string;
  path: string;
  title: string;
  done: boolean;
  task?: Task;
}

const DATED = ["due", "date", "deadline"];
const isoDay = (value: unknown): string | null =>
  /^\d{4}-\d{2}-\d{2}/.exec(formatValue(value).trim())?.[0] ?? null;

export function calendarEntries(
  notes: readonly CalendarSource[],
  now = new Date(),
): CalendarEntry[] {
  const entries: CalendarEntry[] = [];
  for (const note of notes) {
    const from = { path: note.path, title: note.title };
    const journal = /(?:^|\/)(\d{4}-\d{2}-\d{2})\.mdx?$/.exec(note.path)?.[1];
    if (journal)
      entries.push({ ...from, date: journal, kind: "journal", text: "Daily note", done: false });
    else {
      const key = Object.keys(note.frontmatter).find(
        (name) =>
          DATED.includes(name.toLowerCase().replace(/ date$/, "")) &&
          isoDay(note.frontmatter[name]),
      );
      const date = key ? isoDay(note.frontmatter[key]) : null;
      const done = statusKey(formatValue(note.frontmatter.status)) === "done";
      if (date) entries.push({ ...from, date, kind: "note", text: note.title, done });
    }
    const written = writtenOn(note.path, note.frontmatter.created);
    for (const task of findTasks(note.content, { written, now })) {
      if (!task.due) continue;
      const text = readableTask(task.text).replace(/\s*📅\s*\d{4}-\d{2}-\d{2}/u, "");
      entries.push({ ...from, date: task.due, kind: "task", text, done: task.done, task });
    }
  }
  return entries.sort((a, b) => a.date.localeCompare(b.date) || a.text.localeCompare(b.text));
}

/** Six weeks of days around a month, starting on the week's own first day. */
export function monthGrid(year: number, month: number, weekStart: number): string[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() - weekStart + 7) % 7;
  return Array.from({ length: 42 }, (_, index) =>
    dayStamp(new Date(year, month, 1 - lead + index)),
  );
}

export function dayStamp(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Sunday in the US, Monday in most of Europe, Saturday in much of the Middle East. */
export function firstWeekday(locale?: string): number {
  try {
    const where = new Intl.Locale(locale ?? navigator.language) as Intl.Locale & {
      getWeekInfo?: () => { firstDay: number };
      weekInfo?: { firstDay: number };
    };
    return ((where.getWeekInfo?.() ?? where.weekInfo)?.firstDay ?? 1) % 7;
  } catch {
    return 1;
  }
}

/** The dated entries as a calendar file any calendar app opens. */
export function toIcs(entries: readonly CalendarEntry[], now = new Date()): string {
  const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
  const compact = (day: string) => day.replaceAll("-", "");
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  const events = entries
    .filter((entry) => entry.kind !== "journal" && !entry.done)
    .flatMap((entry, index) => {
      const [year, month, day] = entry.date.split("-").map(Number) as [number, number, number];
      return [
        "BEGIN:VEVENT",
        `UID:${compact(entry.date)}-${index}-${entry.path.replace(/[^\w]+/g, "-")}@forkleaf`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${compact(entry.date)}`,
        `DTEND;VALUE=DATE:${compact(dayStamp(new Date(year, month - 1, day + 1)))}`,
        `SUMMARY:${escape(entry.text)}`,
        `DESCRIPTION:${escape(entry.path)}`,
        "END:VEVENT",
      ];
    });
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ForkLeaf//Notes//EN",
    ...events,
    "END:VCALENDAR",
  ]
    .map(folded)
    .join("\r\n")
    .concat("\r\n");
}

/** Lines are at most 75 bytes; a longer one goes on after a space. */
function folded(line: string): string {
  const bytes = new TextEncoder();
  const parts: string[] = [];
  let part = "";
  let used = 0;
  for (const letter of line) {
    const size = bytes.encode(letter).length;
    if (used + size > 74) {
      parts.push(part);
      part = "";
      used = 0;
    }
    part += letter;
    used += size;
  }
  return [...parts, part].join("\r\n ");
}

// ── Decisions ────────────────────────────────────────────────────────────

export interface DecisionEntry {
  question: string;
  /** What was chosen; empty while it is still open. */
  chosen: string;
  /** The day it was last decided, or the note was written. */
  date: string | null;
  path: string;
  title: string;
}

const FENCE = /^```decision\n([\s\S]*?)\n```$/gm;

/** Every decision, newest first, with the ones still open at the top. */
export function allDecisions(notes: readonly CalendarSource[]): DecisionEntry[] {
  const found: DecisionEntry[] = [];
  for (const note of notes) {
    const from = { path: note.path, title: note.title };
    const written = writtenOn(note.path, note.frontmatter.created);
    for (const match of note.content.matchAll(FENCE)) {
      const decision = parseDecision(match[1]!);
      const date = /^\d{4}-\d{2}-\d{2}/.exec(decision.history.at(-1) ?? "")?.[0] ?? written;
      found.push({
        ...from,
        question: decision.question || "Untitled decision",
        chosen: decision.chosen,
        date,
      });
    }
    for (const text of extractMeeting(note.content.replace(FENCE, "")).decisions) {
      found.push({ ...from, question: "", chosen: text, date: written });
    }
  }
  return found.sort(
    (a, b) =>
      Number(Boolean(a.chosen)) - Number(Boolean(b.chosen)) ||
      (b.date ?? "").localeCompare(a.date ?? "") ||
      a.title.localeCompare(b.title),
  );
}
