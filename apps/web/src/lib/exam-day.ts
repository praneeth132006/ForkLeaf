import type { ExamQuestion } from "@/lib/exam";
import { dateStamp } from "@/lib/templates";

/** The day of the real exam, for each folder studied, kept in this browser. */
const KEY = "forkleaf:exam-days";

function readAll(): Record<string, string> {
  try {
    const found: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "{}");
    return found && typeof found === "object" ? (found as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function examDay(folder: string): string {
  const day = readAll()[folder];
  return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : "";
}

export function setExamDay(folder: string, day: string): void {
  const all = readAll();
  if (day) all[folder] = day;
  else delete all[folder];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Holds until the window is closed.
  }
}

/**
 * How long is left and what that means each day, in a sentence. The last day
 * is kept free for going over everything once more.
 */
export function dailyPlan(day: string, questions: number, now: Date): string | null {
  if (!day) return null;
  const midnight = (stamp: string) => {
    const [year, month, date] = stamp.split("-").map(Number) as [number, number, number];
    return Date.UTC(year, month - 1, date);
  };
  const left = Math.round((midnight(day) - midnight(dateStamp(now))) / 86_400_000);
  if (left < 0) return "That day has passed.";
  if (left === 0) return "It is today. Good luck.";
  if (left === 1) return "It is tomorrow. Go over what you missed last time.";
  const each = Math.ceil(questions / (left - 1));
  if (questions === 0) return `${left} days left.`;
  return `${left} days left. ${each} question${each === 1 ? "" : "s"} a day covers all ${questions}, with the last day free to go over them.`;
}

/** Every question to answer on paper, with the answers on their own pages after. */
export function revisionSheet(title: string, questions: readonly ExamQuestion[]): string {
  const line = (text: string) => text.replace(/\s*\n+\s*/g, " ").trim();
  return [
    `# ${title}`,
    "",
    ...questions.flatMap((question, index) => [`${index + 1}. ${line(question.prompt)}`, ""]),
    "## Answers",
    "",
    ...questions.flatMap((question, index) => [`${index + 1}. ${line(question.expected)}`, ""]),
  ].join("\n");
}
