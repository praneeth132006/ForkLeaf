"use client";

import { useEffect, useMemo, useState } from "react";
import { Dialog } from "@/components/Dialog";
import { SealedNotice } from "@/components/SealedNotice";
import { ShowMore, useShown } from "@/components/ShowMore";
import {
  allDecisions,
  calendarEntries,
  dayStamp,
  firstWeekday,
  monthGrid,
  toIcs,
  type CalendarEntry,
  type CalendarSource,
} from "@/lib/calendar";

/**
 * A month of what the notes have dates for, and a list of what was decided.
 *
 * Read from the notes each time it opens. Nothing is kept here, so a date is
 * changed where it is written.
 */
export function CalendarDialog({
  view: initialView = "calendar",
  onClose,
  loadNotes,
  onOpenNote,
}: {
  view?: "calendar" | "decisions";
  onClose: () => void;
  loadNotes: () => Promise<CalendarSource[]>;
  onOpenNote: (path: string) => void;
}) {
  const [view, setView] = useState(initialView);
  const [notes, setNotes] = useState<CalendarSource[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    loadNotes().then(
      (found) => live && setNotes(found),
      (error: unknown) =>
        live &&
        setProblem(error instanceof Error ? error.message : "Your notes could not be read."),
    );
    return () => {
      live = false;
    };
    // Read once, when it opens: the caller's function is new on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Dialog
      title={view === "calendar" ? "Calendar" : "Decisions"}
      subtitle={
        view === "calendar"
          ? "To-dos and notes with a date, and your daily notes"
          : "Everything the notes say was decided, open questions first"
      }
      onClose={onClose}
      wide
      steady
      expandable
    >
      <div className="flex min-h-full flex-col gap-3 text-[13px]">
        <div role="group" aria-label="View" className="flex gap-1.5">
          {(["calendar", "decisions"] as const).map((each) => (
            <button
              key={each}
              type="button"
              aria-pressed={view === each}
              onClick={() => setView(each)}
              className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium ${
                view === each
                  ? "border-transparent bg-[var(--fl-accent)] text-[var(--fl-accent-contrast)]"
                  : "border-[var(--fl-border)] text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
              }`}
            >
              {each === "calendar" ? "Calendar" : "Decisions"}
            </button>
          ))}
        </div>
        <SealedNotice />
        {problem && (
          <p role="alert" className="text-[var(--fl-danger)]">
            {problem}
          </p>
        )}
        {!notes && !problem && (
          <p role="status" className="text-[var(--fl-muted)]">
            Reading your notes…
          </p>
        )}
        {notes && view === "calendar" && <Month notes={notes} onOpenNote={onOpenNote} />}
        {notes && view === "decisions" && <Decisions notes={notes} onOpenNote={onOpenNote} />}
      </div>
    </Dialog>
  );
}

const quiet =
  "rounded-lg border border-[var(--fl-border)] px-2 py-1 text-[12px] text-[var(--fl-text)] hover:bg-[var(--fl-elevated)]";

/** A day in words, in the reader's own language. */
const spoken = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

function Month({
  notes,
  onOpenNote,
}: {
  notes: CalendarSource[];
  onOpenNote: (path: string) => void;
}) {
  const [now] = useState(() => new Date());
  const today = dayStamp(now);
  const [shown, setShown] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [picked, setPicked] = useState(today);
  const entries = useMemo(() => calendarEntries(notes, now), [notes, now]);
  const byDay = useMemo(() => {
    const days = new Map<string, CalendarEntry[]>();
    for (const entry of entries) days.set(entry.date, [...(days.get(entry.date) ?? []), entry]);
    return days;
  }, [entries]);
  const days = monthGrid(shown.year, shown.month, firstWeekday());
  const prefix = `${shown.year}-${String(shown.month + 1).padStart(2, "0")}`;
  const move = (by: number) => {
    const next = new Date(shown.year, shown.month + by, 1);
    setShown({ year: next.getFullYear(), month: next.getMonth() });
  };
  const list = byDay.get(picked) ?? [];
  const waiting = entries.some((entry) => entry.kind !== "journal" && !entry.done);

  const download = () => {
    const url = URL.createObjectURL(new Blob([toIcs(entries)], { type: "text/calendar" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "forkleaf.ics";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => move(-1)}
          className={quiet}
        >
          ‹
        </button>
        <h3 aria-live="polite" className="min-w-[9rem] text-center font-semibold">
          {new Date(shown.year, shown.month, 1).toLocaleDateString(undefined, {
            month: "long",
            year: "numeric",
          })}
        </h3>
        <button type="button" aria-label="Next month" onClick={() => move(1)} className={quiet}>
          ›
        </button>
        <button
          type="button"
          onClick={() => {
            setShown({ year: now.getFullYear(), month: now.getMonth() });
            setPicked(today);
          }}
          className={quiet}
        >
          Today
        </button>
        {waiting && (
          <button
            type="button"
            onClick={download}
            title="A file Google Calendar, Outlook and Apple Calendar can open. It does not update by itself."
            className={`${quiet} ml-auto`}
          >
            Download .ics
          </button>
        )}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.slice(0, 7).map((day) => (
          <span key={day} className="text-center text-[11px] text-[var(--fl-muted)]">
            {new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" })}
          </span>
        ))}
        {days.map((day) => {
          const all = byDay.get(day) ?? [];
          const left = all.filter((entry) => entry.kind !== "journal" && !entry.done);
          const late = day < today && left.some((entry) => entry.kind === "task");
          return (
            <button
              key={day}
              type="button"
              aria-pressed={picked === day}
              aria-current={day === today ? "date" : undefined}
              aria-label={`${spoken(day)}, ${all.length === 0 ? "nothing" : `${all.length} item${all.length === 1 ? "" : "s"}`}`}
              onClick={() => setPicked(day)}
              className={`flex min-h-[3.25rem] min-w-0 flex-col gap-0.5 rounded-lg border p-1 text-left ${
                picked === day
                  ? "border-[var(--fl-accent)] bg-[var(--fl-accent-soft)]"
                  : "border-[var(--fl-border)] hover:bg-[var(--fl-elevated)]"
              } ${day.startsWith(prefix) ? "" : "opacity-55"}`}
            >
              <span
                className={`text-[11.5px] ${
                  day === today ? "font-bold text-[var(--fl-accent)]" : "text-[var(--fl-muted)]"
                }`}
              >
                {Number(day.slice(8))}
                {all.some((entry) => entry.kind === "journal") && " ·"}
              </span>
              {left[0] && (
                <span
                  className={`hidden truncate text-[11px] sm:block ${
                    late ? "text-[var(--fl-danger)]" : "text-[var(--fl-text)]"
                  }`}
                >
                  {left[0].text}
                </span>
              )}
              {left.length > 0 && (
                <span
                  className={`text-[10.5px] ${late ? "text-[var(--fl-danger)]" : "text-[var(--fl-muted)]"} ${
                    left.length > 1 ? "" : "sm:hidden"
                  }`}
                >
                  {left.length > 1 ? `+${left.length - 1}` : "1"}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <section aria-label={spoken(picked)}>
        <h4 className="mb-1.5 font-semibold">{spoken(picked)}</h4>
        {list.length === 0 ? (
          <p className="text-[var(--fl-muted)]">
            {entries.length === 0
              ? "No note has a date yet. Write “by 14 Sep” in a to-do, or give a note a “due” property."
              : "Nothing on this day."}
          </p>
        ) : (
          <ul className="space-y-1">
            {list.map((entry, index) => (
              <li key={index} className="flex items-baseline gap-2">
                <span aria-hidden="true" className="w-4 shrink-0 text-center">
                  {entry.kind === "task" ? (entry.done ? "☑" : "☐") : "▪"}
                </span>
                <span
                  className={`min-w-0 flex-1 ${entry.done ? "text-[var(--fl-muted)] line-through" : ""}`}
                >
                  {entry.text}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenNote(entry.path)}
                  className="max-w-[45%] shrink-0 truncate text-[12px] text-[var(--fl-accent)] underline underline-offset-2"
                >
                  {entry.title}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Decisions({
  notes,
  onOpenNote,
}: {
  notes: CalendarSource[];
  onOpenNote: (path: string) => void;
}) {
  const [query, setQuery] = useState("");
  const every = useMemo(() => allDecisions(notes), [notes]);
  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return every.filter((each) => {
      const text = `${each.question} ${each.chosen} ${each.title}`.toLowerCase();
      return words.every((word) => text.includes(word));
    });
  }, [every, query]);
  const [count, more] = useShown(query, 50);

  if (every.length === 0) {
    return (
      <p className="max-w-xl leading-relaxed text-[var(--fl-muted)]">
        No decisions yet. Type <code>/decision</code> in a note to weigh one up, or write a line
        such as “Decision: launch on Monday”.
      </p>
    );
  }
  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Filter"
        aria-label="Filter decisions"
        className="w-56 rounded-lg border border-[var(--fl-field)] bg-[var(--fl-surface)] px-2 py-1"
      />
      <ul className="space-y-2">
        {found.slice(0, count).map((each, index) => (
          <li key={index} className="rounded-lg border border-[var(--fl-border)] p-2.5">
            <p className="text-[var(--fl-text)]">
              {each.question && <span className="font-medium">{each.question} </span>}
              {each.chosen ? (
                <span className={each.question ? "text-[var(--fl-accent)]" : ""}>
                  {each.chosen}
                </span>
              ) : (
                <span className="rounded border border-dashed border-[var(--fl-border-strong)] px-1.5 py-0.5 text-[11px] text-[var(--fl-muted)]">
                  Still open
                </span>
              )}
            </p>
            <p className="mt-0.5 flex flex-wrap gap-x-2 text-[12px] text-[var(--fl-muted)]">
              {each.date && <time dateTime={each.date}>{each.date}</time>}
              <button
                type="button"
                onClick={() => onOpenNote(each.path)}
                className="underline underline-offset-2 hover:text-[var(--fl-text)]"
              >
                {each.title}
              </button>
            </p>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p className="text-[var(--fl-muted)]">Nothing matches “{query}”.</p>}
      <ShowMore shown={count} total={found.length} onMore={more} what="decisions" />
    </>
  );
}
