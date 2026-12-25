import { extractTags } from "@forkleaf/markdown-engine";
import { displayValue } from "@/lib/folder-views";
import { findTasks, readableTask } from "@/lib/tasks";
import { dateStamp } from "@/lib/templates";

/**
 * The everyday part of Obsidian's Dataview, so a vault brought here keeps its
 * tables: TABLE, LIST and TASK, with FROM, WHERE, SORT and LIMIT. What is not
 * understood is said by name; a table that is quietly wrong is worse than none.
 */
export interface QueryNote {
  path: string;
  title: string;
  content: string;
  frontmatter: Record<string, unknown>;
}

export interface QueryResult {
  columns: string[];
  rows: { path: string; title: string; cells: string[] }[];
  /** How many matched, when LIMIT left some out. */
  total: number;
}

class QueryError extends Error {}

type Test = (note: QueryNote) => boolean;

function field(note: QueryNote, name: string): unknown {
  const key = name.toLowerCase();
  const parts = note.path.split("/");
  if (key === "file.name") return parts.at(-1)!.replace(/\.[^.]+$/, "");
  if (key === "file.link" || key === "title") return note.title;
  if (key === "file.path") return note.path;
  if (key === "file.folder") return parts.slice(0, -1).join("/");
  if (key === "file.tags" || key === "tags")
    return extractTags(note.content, note.frontmatter.tags);
  if (key.startsWith("file."))
    throw new QueryError(
      `${name} is not known here. Use file.name, file.folder, file.path or file.tags.`,
    );
  const found = Object.keys(note.frontmatter).find((each) => each.toLowerCase() === key);
  return found === undefined ? undefined : note.frontmatter[found];
}

const NAME = /^[\p{L}_][\p{L}\p{N}_.-]*$/u;

function fieldName(text: string): string {
  const name = text.trim();
  if (!NAME.test(name)) throw new QueryError(`“${name}” is not a property this can read.`);
  return name;
}

/** Splits outside quotes and brackets. */
function parts(text: string, at: RegExp): string[] {
  const out: string[] = [];
  let quote = false;
  let depth = 0;
  let from = 0;
  for (let index = 0; index < text.length; index++) {
    if (text[index] === '"') quote = !quote;
    if (quote) continue;
    if (text[index] === "(") depth++;
    if (text[index] === ")") depth--;
    if (depth > 0) continue;
    const match = new RegExp(at.source, "iy");
    match.lastIndex = index;
    const found = match.exec(text);
    if (!found) continue;
    out.push(text.slice(from, index));
    index += found[0].length - 1;
    from = index + 1;
  }
  return [...out, text.slice(from)].map((part) => part.trim());
}

function literal(text: string, now: Date): string | number | boolean {
  const value = text.trim();
  if (/^".*"$/.test(value)) return value.slice(1, -1);
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  if (/^(true|false)$/i.test(value)) return value.toLowerCase() === "true";
  const date = /^date\(\s*(today|tomorrow|yesterday|\d{4}-\d{2}-\d{2})\s*\)$/i.exec(value)?.[1];
  if (date) {
    const shift = { today: 0, tomorrow: 1, yesterday: -1 }[date.toLowerCase()];
    if (shift === undefined) return date;
    return dateStamp(new Date(now.getFullYear(), now.getMonth(), now.getDate() + shift));
  }
  throw new QueryError(`“${value}” is not a value this can compare with. Put words in "quotes".`);
}

function compare(a: unknown, b: unknown): number {
  const [left, right] = [a, b].map((each) =>
    typeof each === "number" ? each : displayValue(each),
  );
  if (left !== "" && right !== "" && !Number.isNaN(Number(left)) && !Number.isNaN(Number(right)))
    return Number(left) - Number(right);
  return String(left).localeCompare(String(right), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

function condition(text: string, now: Date): Test {
  const either = parts(text, /\s(?:or|\|\|)\s/);
  if (either.length > 1) {
    const tests = either.map((each) => condition(each, now));
    return (note) => tests.some((test) => test(note));
  }
  const both = parts(text, /\s(?:and|&&)\s/);
  if (both.length > 1) {
    const tests = both.map((each) => condition(each, now));
    return (note) => tests.every((test) => test(note));
  }
  const bare = text.trim();
  if (/^\([\s\S]*\)$/.test(bare)) return condition(bare.slice(1, -1), now);
  if (bare.startsWith("!") && !bare.startsWith("!=")) {
    const test = condition(bare.slice(1), now);
    return (note) => !test(note);
  }
  const contains = /^contains\(\s*([^,]+?)\s*,\s*([\s\S]+)\)$/i.exec(bare);
  if (contains) {
    const name = fieldName(contains[1]!);
    const wanted = String(literal(contains[2]!, now)).toLowerCase().replace(/^#/, "");
    return (note) => {
      const value = field(note, name);
      return Array.isArray(value)
        ? value.some((each) => String(each).toLowerCase() === wanted)
        : displayValue(value).toLowerCase().includes(wanted);
    };
  }
  const compared = /^([^!<>="]+?)\s*(!=|<=|>=|=|<|>)\s*([\s\S]+)$/.exec(bare);
  if (compared) {
    const name = fieldName(compared[1]!);
    const wanted = literal(compared[3]!, now);
    const sign = compared[2]!;
    return (note) => {
      const value = field(note, name);
      const empty = displayValue(value) === "";
      if (sign === "=") return !empty && compare(value, wanted) === 0;
      if (sign === "!=") return empty || compare(value, wanted) !== 0;
      if (empty) return false;
      const order = compare(value, wanted);
      return sign === "<"
        ? order < 0
        : sign === ">"
          ? order > 0
          : sign === "<="
            ? order <= 0
            : order >= 0;
    };
  }
  const name = fieldName(bare);
  return (note) => {
    const value = field(note, name);
    return displayValue(value) !== "" && value !== false;
  };
}

function source(text: string): Test {
  const either = parts(text, /\sor\s/);
  if (either.length > 1) {
    const tests = either.map(source);
    return (note) => tests.some((test) => test(note));
  }
  const both = parts(text, /\sand\s/);
  if (both.length > 1) {
    const tests = both.map(source);
    return (note) => tests.every((test) => test(note));
  }
  const bare = text.trim();
  if (/^\([\s\S]*\)$/.test(bare)) return source(bare.slice(1, -1));
  if (/^[-!]/.test(bare)) {
    const test = source(bare.slice(1));
    return (note) => !test(note);
  }
  const folder = /^"([^"]*)"$/.exec(bare)?.[1]?.replace(/^\/|\/$/g, "");
  if (folder !== undefined) {
    return (note) =>
      folder === "" ||
      note.path.startsWith(`${folder}/`) ||
      note.path.replace(/\.mdx?$/i, "") === folder;
  }
  const tag = /^#([^\s()"]+)$/.exec(bare)?.[1]?.toLowerCase();
  if (tag) {
    return (note) =>
      extractTags(note.content, note.frontmatter.tags).some(
        (each) => each.toLowerCase() === tag || each.toLowerCase().startsWith(`${tag}/`),
      );
  }
  throw new QueryError(`FROM takes a "folder" or a #tag, not ${bare}.`);
}

/** Runs a query over the notes, or throws a sentence saying what it could not read. */
export function runQuery(text: string, notes: readonly QueryNote[], now = new Date()): QueryResult {
  const flat = text
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  const kind = /^(table|list|task)\b/i.exec(flat)?.[1]?.toLowerCase();
  if (!kind) {
    throw new QueryError(
      flat
        ? "A query starts with TABLE, LIST or TASK."
        : 'Write a query, such as TABLE status FROM "projects".',
    );
  }
  const clauses = { head: "", from: "", where: "", sort: "", limit: "" };
  const words = [
    ...` ${flat.slice(kind.length)}`.matchAll(
      /"[^"]*"|\b(from|where|sort|limit|group by|flatten)\b/gi,
    ),
  ].filter((match) => match[1]);
  const rest = ` ${flat.slice(kind.length)}`;
  clauses.head = rest.slice(0, words[0]?.index ?? rest.length).trim();
  words.forEach((word, index) => {
    const name = word[1]!.toLowerCase();
    const body = rest
      .slice(word.index + word[0].length, words[index + 1]?.index ?? rest.length)
      .trim();
    if (!(name in clauses))
      throw new QueryError(`${word[1]!.toUpperCase()} is not supported here.`);
    if (!body) throw new QueryError(`${word[1]!.toUpperCase()} has nothing after it.`);
    const key = name as keyof typeof clauses;
    clauses[key] = clauses[key] && key === "where" ? `(${clauses[key]}) and (${body})` : body;
  });

  let found = [...notes];
  if (clauses.from) found = found.filter(source(clauses.from));
  if (clauses.where) found = found.filter(condition(clauses.where, now));
  const orders = clauses.sort ? parts(clauses.sort, /,/) : ["file.name"];
  const sorts = orders.map((each) => {
    const [, name, way] = /^(.*?)(?:\s+(asc|desc|ascending|descending))?$/i.exec(each)!;
    return { name: fieldName(name!), down: /^desc/i.test(way ?? "") };
  });
  found.sort((a, b) => {
    for (const { name, down } of sorts) {
      const [left, right] = [field(a, name), field(b, name)];
      const [none, nothing] = [displayValue(left) === "", displayValue(right) === ""];
      // Notes without the property go last, whichever way it is sorted.
      if (none !== nothing) return none ? 1 : -1;
      const order = compare(left, right);
      if (order !== 0) return down ? -order : order;
    }
    return 0;
  });

  if (clauses.limit && !/^\d+$/.test(clauses.limit)) throw new QueryError("LIMIT takes a number.");
  const limit = clauses.limit ? Number(clauses.limit) : 200;

  let columns: string[];
  let rows: QueryResult["rows"];
  if (kind === "task") {
    if (clauses.head) throw new QueryError("TASK takes no properties.");
    columns = ["Task"];
    rows = found.flatMap((note) =>
      findTasks(note.content).map((task) => ({
        path: note.path,
        title: note.title,
        cells: [`${task.done ? "☑" : "☐"} ${readableTask(task.text)}`],
      })),
    );
  } else {
    const picked = clauses.head.replace(/^without id\b/i, "").trim();
    const wanted = (picked ? parts(picked, /,/) : []).map((each) => {
      const [, name, label] = /^(.*?)(?:\s+as\s+"?([^"]+)"?)?$/i.exec(each)!;
      return { name: fieldName(name!), label: label ?? name!.trim() };
    });
    columns = wanted.map(({ label }) => label);
    rows = found.map((note) => ({
      path: note.path,
      title: note.title,
      cells: wanted.map(({ name }) => displayValue(field(note, name))),
    }));
  }
  return { columns, rows: rows.slice(0, limit), total: rows.length };
}
