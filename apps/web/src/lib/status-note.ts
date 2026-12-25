import { findTasks, readableTask, peopleIn, dueState, byDue, type TaskSource } from "@/lib/tasks";
import { dateStamp } from "@/lib/templates";

/**
 * Where things stand, written from the to-dos: what is late, what is next,
 * what has no date and what is finished. For a folder, or for one person.
 */
export function statusNote(
  notes: readonly TaskSource[],
  filter: { person?: string; folder?: string },
  now = new Date(),
): { title: string; content: string } {
  const today = dateStamp(now);
  const week = new Date(now);
  week.setDate(week.getDate() + 7);
  const soon = dateStamp(week);
  const person = filter.person?.toLowerCase();

  const all = notes
    .filter((note) => !filter.folder || note.path.startsWith(`${filter.folder}/`))
    // An earlier status note would report itself.
    .filter((note) => !/^status\//.test(note.path))
    .flatMap((note) =>
      findTasks(note.content, { written: note.written ?? null, now }).map((task) => ({
        ...task,
        note,
      })),
    )
    .filter((task) => !person || peopleIn(task.text).some((name) => name.toLowerCase() === person))
    .sort(byDue);
  const open = all.filter((task) => !task.done);
  const late = open.filter((task) => task.due && dueState(task.due, today) === "overdue");
  const next = open.filter((task) => task.due && task.due >= today && task.due <= soon);
  const later = open.filter((task) => task.due && task.due > soon);
  const undated = open.filter((task) => !task.due);
  const done = all.filter((task) => task.done);

  // Plain list items, not boxes: a copy with a box would be a second to-do.
  const section = (heading: string, tasks: typeof all) =>
    tasks.length === 0
      ? []
      : [
          `## ${heading} (${tasks.length})`,
          "",
          ...tasks.map(
            (task) =>
              `- ${readableTask(task.text)} — [[${task.note.path.replace(/\.mdx?$/i, "")}|${task.note.title.replace(/[[\]|]/g, " ")}]]`,
          ),
          "",
        ];

  const about = [filter.folder?.split("/").pop(), filter.person && `@${filter.person}`]
    .filter(Boolean)
    .join(" ");
  return {
    title: `${today} Status${about ? ` ${about}` : ""}`,
    content: [
      `${open.length} open, ${late.length} overdue, ${done.length} done.`,
      "",
      ...section("Overdue", late),
      ...section("Due in the next seven days", next),
      ...section("Later", later),
      ...section("No date", undated),
      ...section("Done", done),
    ].join("\n"),
  };
}
