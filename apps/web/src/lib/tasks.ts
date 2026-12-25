import { readDue, type DueContext } from "@/lib/due-date";

/**
 * Every unfinished to-do in the notebook, in one place.
 *
 * A `- [ ]` line is the one piece of structure people reliably put in notes,
 * and the one this app did nothing with: a to-do written in Tuesday's meeting
 * note is invisible from Wednesday's. This reads them back out.
 *
 * The syntax is GitHub's task list, and the due date is the Obsidian Tasks
 * dialect (`📅 2026-09-14`) or however people say it ("by 28 Dec", see
 * `due-date`) — dialects rather than inventions, because these are files other tools will read. Nothing here
 * adds markup to a note; ticking a box changes exactly one character.
 */

export interface Task {
  /** Zero-based line in the note's body. */
  line: number;
  /** The words after the checkbox, as written. */
  text: string;
  done: boolean;
  /** `YYYY-MM-DD`, when the line carries a due date. */
  due: string | null;
  /** A date that could not be placed, as written: "Friday". */
  unclear?: string;
}

export interface NoteTasks {
  path: string;
  title: string;
  tasks: Task[];
}

export interface TaskSource {
  path: string;
  title: string;
  content: string;
  /** `YYYY-MM-DD` it was written, when known; "by Friday" counts from it. */
  written?: string | null;
}

// A quote or a callout may hold to-dos too, so `>` is allowed in front.
const TASK_LINE = /^((?:\s*>)*\s*(?:[-*+]|\d+[.)])\s+\[)([ xX])(\]\s+)(.*)$/;
const FENCE = /^(?:\s*>)*\s*(```|~~~)/;

export function findTasks(content: string, context: DueContext = {}): Task[] {
  const tasks: Task[] = [];
  let fence: string | null = null;

  content.split("\n").forEach((raw, line) => {
    const fenceMatch = FENCE.exec(raw);
    if (fenceMatch) {
      // A to-do inside a code block is an example of a to-do, not one.
      if (fence === null) fence = fenceMatch[1]!;
      else if (fenceMatch[1] === fence) fence = null;
      return;
    }
    if (fence !== null) return;

    const match = TASK_LINE.exec(raw);
    if (!match) return;
    const text = match[4]!.trim();
    // `- [ ] ` with nothing after it is a template's empty slot, not a task.
    if (!text) return;

    const due = readDue(text, context);
    tasks.push({
      line,
      text,
      done: match[2] !== " ",
      due: due?.date ?? null,
      ...(due?.words ? { unclear: due.words } : {}),
    });
  });

  return tasks;
}

/**
 * Ticks or unticks one task, or returns null when it cannot be found.
 *
 * The list was read some time before the click, and the note may have been
 * edited since. The line number is tried first, then the only line with the
 * same words; when neither holds, nothing is written — ticking the wrong box
 * is worse than asking somebody to look again.
 */
export function setTaskDone(content: string, task: Task, done: boolean): string | null {
  return changeTask(content, task, (open, _mark, close, rest) => {
    return `${open}${done ? "x" : " "}${close}${rest}`;
  });
}

/** Rewrites the words of one task, or returns null when it cannot be found. */
export function setTaskText(content: string, task: Task, text: string): string | null {
  return changeTask(content, task, (open, mark, close) => `${open}${mark}${close}${text}`);
}

function changeTask(
  content: string,
  task: Task,
  change: (open: string, mark: string, close: string, rest: string) => string,
): string | null {
  const lines = content.split("\n");

  const matches = (index: number) => {
    const match = TASK_LINE.exec(lines[index] ?? "");
    return match !== null && match[4]!.trim() === task.text;
  };

  let index = matches(task.line) ? task.line : -1;
  if (index === -1) {
    const candidates = lines.map((_, i) => i).filter(matches);
    if (candidates.length !== 1) return null;
    index = candidates[0]!;
  }

  lines[index] = lines[index]!.replace(TASK_LINE, (_, open, mark, close, rest) =>
    change(open, mark, close, rest),
  );
  return lines.join("\n");
}

/** Soonest first; no date, or none that could be placed, last. */
export function byDue(a: Pick<Task, "due">, b: Pick<Task, "due">): number {
  if (a.due === b.due) return 0;
  if (!a.due) return 1;
  if (!b.due) return -1;
  return a.due < b.due ? -1 : 1;
}

/** The words of a to-do as they are read, with links by their names. */
export function readableTask(text: string): string {
  return text
    .replace(/!?\[\[([^\]|]*)\|([^\]]*)\]\]/g, "$2")
    .replace(/!?\[\[([^\]]*)\]\]/g, (_, target: string) => target.split("/").pop()!)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1");
}

/** The notes with open to-dos, the most pressing first. */
export function collectOpenTasks(
  notes: readonly TaskSource[],
  options: { exclude?: (path: string) => boolean; now?: Date } = {},
): NoteTasks[] {
  const found: NoteTasks[] = [];

  for (const note of notes) {
    if (options.exclude?.(note.path)) continue;
    const tasks = findTasks(note.content, { written: note.written ?? null, now: options.now })
      .filter((task) => !task.done)
      .sort(byDue);
    if (tasks.length > 0) found.push({ path: note.path, title: note.title, tasks });
  }

  const soonest = (entry: NoteTasks) =>
    entry.tasks.reduce<string | null>(
      (best, task) => (task.due && (!best || task.due < best) ? task.due : best),
      null,
    );

  return found.sort((a, b) => {
    const dueA = soonest(a);
    const dueB = soonest(b);
    if (dueA && dueB && dueA !== dueB) return dueA < dueB ? -1 : 1;
    if (dueA && !dueB) return -1;
    if (dueB && !dueA) return 1;
    return a.path.localeCompare(b.path);
  });
}

const PERSON = /(?:^|[\s(])@([\p{L}\p{N}][\p{L}\p{M}\p{N}._-]*[\p{L}\p{M}\p{N}]|[\p{L}])/gu;

/** Who a to-do names: `@sam` once each, in the order written. */
export function peopleIn(text: string): string[] {
  return [...new Set([...text.matchAll(PERSON)].map((match) => match[1]!))];
}

/** The words of a to-do given to someone else, or to someone at all. */
export function withPerson(text: string, name: string): string {
  const [holder] = peopleIn(text);
  return holder ? text.replace(`@${holder}`, () => `@${name}`) : `${text.trimEnd()} @${name}`;
}

/** To-dos of one person, or in one folder. An empty filter lets everything through. */
export function filterTasks(
  notes: readonly NoteTasks[],
  filter: { person?: string; folder?: string },
): NoteTasks[] {
  const person = filter.person?.toLowerCase();
  return notes
    .filter((note) => !filter.folder || note.path.startsWith(`${filter.folder}/`))
    .map((note) => ({
      ...note,
      tasks: person
        ? note.tasks.filter((task) =>
            peopleIn(task.text).some((name) => name.toLowerCase() === person),
          )
        : note.tasks,
    }))
    .filter((note) => note.tasks.length > 0);
}

/** "overdue", "today" or "later", against a `YYYY-MM-DD` for today. */
export function dueState(due: string, today: string): "overdue" | "today" | "later" {
  if (due < today) return "overdue";
  return due === today ? "today" : "later";
}
