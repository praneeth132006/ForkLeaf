"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SealedNotice } from "@/components/SealedNotice";
import { Dialog } from "@/components/Dialog";
import { ShowMore, useShown } from "@/components/ShowMore";
import {
  byDue,
  collectOpenTasks,
  dueState,
  filterTasks,
  withPerson,
  peopleIn,
  readableTask,
  type NoteTasks,
  type Task,
  type TaskSource,
} from "@/lib/tasks";
import { withDue } from "@/lib/due-date";
import { statusNote } from "@/lib/status-note";
import { dateStamp } from "@/lib/templates";

/**
 * Every open to-do in the notebook, with a box you can tick from here.
 *
 * Ticking writes the note, the same one-character change as ticking it in the
 * editor, so it syncs and has history like any other edit. A ticked row stays
 * on the list, struck through, until the dialog is closed — a row that
 * vanished under the cursor could not be unticked by somebody who misclicked.
 */

export interface TasksDialogProps {
  onClose: () => void;
  /** Every note in the notebook, read when the dialog opens. */
  loadNotes: () => Promise<TaskSource[]>;
  /** Writes one box; false when the task could not be found in the note. */
  onToggle: (path: string, task: Task, done: boolean) => Promise<boolean>;
  /** Rewrites one to-do's words; false when it could not be found. */
  onReword?: (path: string, task: Task, text: string) => Promise<boolean>;
  /** Makes a note of where things stand. */
  onStatus?: (title: string, content: string) => void;
  onOpenNote: (path: string) => void;
  /** For tests; defaults to the clock. */
  now?: Date;
}

type State =
  | { kind: "reading" }
  | { kind: "done"; notes: NoteTasks[]; sources: TaskSource[] }
  | { kind: "error"; message: string };

const choice =
  "max-w-56 rounded-lg border border-[var(--fl-border)] bg-[var(--fl-surface)] px-2 py-1 text-[var(--fl-text)]";

/** How many to-dos of one note are listed before the rest fold away. */
const FEW = 8;

const keyOf = (path: string, task: Task) => `${path}::${task.line}::${task.text}`;

function TaskRow({
  task,
  today,
  done,
  onToggle,
  from,
  onOpen,
  people = [],
  onReword,
}: {
  task: Task;
  today: string;
  done: boolean;
  onToggle: () => void;
  /** The note's title, where the list is not already grouped by note. */
  from?: string;
  onOpen?: () => void;
  people?: readonly string[];
  onReword?: (text: string) => void;
}) {
  const inDays = (days: number) => {
    const day = new Date(`${today}T12:00:00`);
    day.setDate(day.getDate() + days);
    return dateStamp(day);
  };
  const state = task.due ? dueState(task.due, today) : null;
  return (
    <li className="flex items-start gap-2">
      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2">
        <input
          type="checkbox"
          checked={done}
          onChange={onToggle}
          className="mt-[3px] accent-[var(--fl-accent)]"
        />
        <span
          className={`min-w-0 flex-1 ${
            done ? "text-[var(--fl-muted)] line-through" : "text-[var(--fl-text)]"
          }`}
        >
          {readableTask(task.text)}
        </span>
        {!done && !state && task.unclear && (
          <span
            title="Write a date, such as 14 Sep, to have this sorted and marked when it is late"
            className="shrink-0 rounded border border-dashed border-[var(--fl-border-strong)] px-1.5 py-0.5 text-[11px] text-[var(--fl-muted)]"
          >
            {task.unclear}: which one?
          </span>
        )}
        {state && !done && (
          <span
            title={task.due ?? undefined}
            className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${
              state === "overdue"
                ? "bg-[var(--fl-danger)] text-white"
                : state === "today"
                  ? "bg-[var(--fl-accent)] text-[var(--fl-accent-contrast)]"
                  : "border border-[var(--fl-border)] text-[var(--fl-muted)]"
            }`}
          >
            {state === "overdue" ? "Overdue" : state === "today" ? "Today" : task.due}
          </span>
        )}
      </label>
      {onReword && !done && (
        <select
          aria-label={`Move or give away: ${readableTask(task.text)}`}
          value=""
          onChange={(event) => {
            const [kind, value] = event.target.value.split(/:([\s\S]*)/) as [string, string];
            onReword(kind === "day" ? withDue(task.text, value) : withPerson(task.text, value));
          }}
          className="w-[4.6rem] shrink-0 rounded border border-[var(--fl-border)] bg-[var(--fl-surface)] px-1 py-0.5 text-[11.5px] text-[var(--fl-muted)]"
        >
          <option value="" disabled>
            Later…
          </option>
          <option value={`day:${inDays(1)}`}>Tomorrow</option>
          <option value={`day:${inDays(3)}`}>In 3 days</option>
          <option value={`day:${inDays(7)}`}>In a week</option>
          <option value={`day:${inDays(30)}`}>In a month</option>
          {people.length > 0 && (
            <optgroup label="Give to">
              {people.map((name) => (
                <option key={name} value={`to:${name}`}>
                  @{name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      )}
      {from && (
        <button
          type="button"
          onClick={onOpen}
          className="max-w-[40%] shrink-0 truncate text-[12px] text-[var(--fl-muted)] underline decoration-dotted underline-offset-2"
        >
          {from}
        </button>
      )}
    </li>
  );
}

export function TasksDialog({
  onClose,
  loadNotes,
  onToggle,
  onReword,
  onStatus,
  onOpenNote,
  now,
}: TasksDialogProps) {
  const [state, setState] = useState<State>({ kind: "reading" });
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const today = dateStamp(now ?? new Date());

  /**
   * Bumped to read the notebook again.
   *
   * The reader is held in a ref rather than listed as a dependency: callers
   * pass it inline, so it is a new function on every render, and an effect
   * keyed on it would read the whole notebook in a loop.
   */
  const [generation, setGeneration] = useState(0);
  const loadRef = useRef(loadNotes);
  useEffect(() => {
    loadRef.current = loadNotes;
  }, [loadNotes]);

  useEffect(() => {
    let live = true;
    loadRef.current().then(
      (sources) => {
        if (live) setState({ kind: "done", notes: collectOpenTasks(sources), sources });
      },
      (error: unknown) => {
        if (!live) return;
        setState({
          kind: "error",
          message: error instanceof Error ? error.message : "Your notebook could not be read.",
        });
      },
    );
    return () => {
      live = false;
    };
  }, [generation]);

  const read = () => {
    setState({ kind: "reading" });
    setGeneration((value) => value + 1);
  };

  const toggle = async (path: string, task: Task) => {
    const key = keyOf(path, task);
    const done = !ticked.has(key);
    setProblem(null);

    const written = await onToggle(path, task, done);
    if (!written) {
      setProblem("That to-do has changed since this list was read, so nothing was ticked.");
      void read();
      return;
    }
    setTicked((current) => {
      const next = new Set(current);
      if (done) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const reword = async (path: string, task: Task, text: string) => {
    setProblem(null);
    if (text === task.text) return;
    if (!(await onReword!(path, task, text)))
      setProblem("That to-do has changed since this list was read, so nothing was changed.");
    // Read again in place: it may belong somewhere else in the list now.
    setGeneration((value) => value + 1);
  };

  const [person, setPerson] = useState("");
  const [folder, setFolder] = useState("");
  const every = useMemo(() => (state.kind === "done" ? state.notes : []), [state]);
  const people = useMemo(() => {
    const names = new Map<string, string>();
    for (const task of every.flatMap((note) => note.tasks)) {
      for (const name of peopleIn(task.text)) {
        if (!names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
      }
    }
    return [...names.values()].sort((a, b) => a.localeCompare(b));
  }, [every]);
  const folders = useMemo(
    () =>
      [
        ...new Set(
          every.flatMap((note) => {
            const parts = note.path.split("/").slice(0, -1);
            return parts.map((_, at) => parts.slice(0, at + 1).join("/"));
          }),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [every],
  );
  const notes = useMemo(() => filterTasks(every, { person, folder }), [every, person, folder]);
  const [byDate, setByDate] = useState(false);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  const flat = useMemo(
    () =>
      notes
        .flatMap((note) => note.tasks.map((task) => ({ note, task })))
        .sort((a, b) => byDue(a.task, b.task)),
    [notes],
  );
  const [count, more] = useShown(`${person}\n${folder}\n${byDate}`, 50);
  const open = notes.reduce(
    (sum, note) => sum + note.tasks.filter((task) => !ticked.has(keyOf(note.path, task))).length,
    0,
  );
  const overdue = notes.reduce(
    (sum, note) =>
      sum +
      note.tasks.filter(
        (task) =>
          task.due &&
          dueState(task.due, today) === "overdue" &&
          !ticked.has(keyOf(note.path, task)),
      ).length,
    0,
  );

  return (
    <Dialog
      title="Open to-dos"
      subtitle="Every unticked box in the notebook, soonest due first"
      onClose={onClose}
      wide
      expandable
    >
      <SealedNotice />
      {state.kind === "reading" && (
        <p role="status" className="text-[13px] text-[var(--fl-muted)]">
          Reading your notes…
        </p>
      )}

      {state.kind === "error" && (
        <p role="alert" className="text-[13px] text-[var(--fl-danger)]">
          {state.message}
        </p>
      )}

      {state.kind === "done" && every.length === 0 && (
        <div className="text-[13px] leading-relaxed text-[var(--fl-muted)]">
          <p>Nothing left to do.</p>
          <p className="mt-2 max-w-2xl">
            A line like <code>- [ ] Send the draft @sam 📅 2026-09-14</code> in any note shows up
            here. The name and the date are optional, and “by 14 Sep” works too; overdue items come
            first.
          </p>
        </div>
      )}

      {state.kind === "done" && every.length > 0 && (
        <div className="text-[13px] leading-relaxed">
          <p className="text-[var(--fl-text)]">
            {open} open in {notes.length} note{notes.length === 1 ? "" : "s"}
            {overdue > 0 && <span className="text-[var(--fl-danger)]"> · {overdue} overdue</span>}
          </p>

          {
            <div className="mt-2 flex flex-wrap gap-2 text-[12px]">
              <select
                value={byDate ? "date" : "note"}
                onChange={(event) => setByDate(event.target.value === "date")}
                aria-label="Arrange"
                className={choice}
              >
                <option value="note">By note</option>
                <option value="date">By date</option>
              </select>
              {people.length > 0 && (
                <select
                  value={person}
                  onChange={(event) => setPerson(event.target.value)}
                  aria-label="Whose to-dos"
                  className={choice}
                >
                  <option value="">Everyone</option>
                  {people.map((name) => (
                    <option key={name} value={name}>
                      @{name}
                    </option>
                  ))}
                </select>
              )}
              {folders.length > 0 && (
                <select
                  value={folder}
                  onChange={(event) => setFolder(event.target.value)}
                  aria-label="Folder"
                  className={choice}
                >
                  <option value="">Every folder</option>
                  {folders.map((path) => (
                    <option key={path} value={path}>
                      {path}
                    </option>
                  ))}
                </select>
              )}
              {onStatus && state.kind === "done" && (
                <button
                  type="button"
                  onClick={() => {
                    const made = statusNote(state.sources, { person, folder }, now);
                    onStatus(made.title, made.content);
                  }}
                  title="A note of what is overdue, next and done, for the person and folder chosen here"
                  className="ml-auto rounded-lg border border-[var(--fl-border)] px-2 py-1 text-[var(--fl-text)] hover:bg-[var(--fl-elevated)]"
                >
                  Write a status note
                </button>
              )}
            </div>
          }

          {problem && (
            <p role="alert" className="mt-2 text-[12.5px] text-[var(--fl-danger)]">
              {problem}
            </p>
          )}

          {byDate ? (
            <ul className="mt-3 space-y-1.5">
              {flat.slice(0, count).map(({ note, task }) => (
                <TaskRow
                  key={keyOf(note.path, task)}
                  task={task}
                  today={today}
                  done={ticked.has(keyOf(note.path, task))}
                  onToggle={() => void toggle(note.path, task)}
                  people={people}
                  {...(onReword
                    ? { onReword: (text: string) => void reword(note.path, task, text) }
                    : {})}
                  from={note.title}
                  onOpen={() => onOpenNote(note.path)}
                />
              ))}
            </ul>
          ) : (
            <ul className="mt-3 space-y-2">
              {notes.slice(0, count).map((note) => {
                const all = opened.has(note.path) || note.tasks.length <= FEW + 1;
                return (
                  <li
                    key={note.path}
                    className="rounded-lg border border-[var(--fl-border)] bg-[var(--fl-elevated)] p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenNote(note.path)}
                      className="block max-w-full truncate text-left text-[13px] font-medium text-[var(--fl-text)] underline decoration-dotted underline-offset-2"
                    >
                      {note.title}
                    </button>
                    <span className="block truncate font-mono text-[11px] text-[var(--fl-muted)]">
                      {note.path}
                    </span>

                    <ul className="mt-1.5 space-y-1">
                      {(all ? note.tasks : note.tasks.slice(0, FEW)).map((task) => (
                        <TaskRow
                          key={keyOf(note.path, task)}
                          task={task}
                          today={today}
                          done={ticked.has(keyOf(note.path, task))}
                          onToggle={() => void toggle(note.path, task)}
                          people={people}
                          {...(onReword
                            ? { onReword: (text: string) => void reword(note.path, task, text) }
                            : {})}
                        />
                      ))}
                    </ul>
                    {/* One exam can leave forty things to go over; they should
                        not push everything else out of sight. */}
                    {!all && (
                      <button
                        type="button"
                        onClick={() => setOpened((now) => new Set([...now, note.path]))}
                        className="mt-1.5 text-[12px] text-[var(--fl-accent)] underline underline-offset-2"
                      >
                        Show {note.tasks.length - FEW} more in this note
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <ShowMore
            shown={count}
            total={byDate ? flat.length : notes.length}
            onMore={more}
            what={byDate ? "to-dos" : "notes"}
          />
        </div>
      )}
    </Dialog>
  );
}
