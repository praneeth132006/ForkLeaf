import { foldForSearch } from "@forkleaf/markdown-engine";
import type { Command } from "@/components/CommandPalette";

/**
 * How the editor's commands are sorted into groups, and found again.
 *
 * Forty of them used to sit under "Notes", which told nobody anything. The
 * groups here are what somebody is trying to do, and the list of ids is in one
 * place so a new command that is not in it lands somewhere sensible.
 */

export const GROUP_ORDER = [
  "Write",
  "Organise",
  "Study",
  "Share",
  "View",
  "Templates",
  "Sync",
  "Advanced",
  "Go to",
  "Insert",
];

const GROUPS: Record<string, readonly string[]> = {
  Write: [
    "new-note",
    "today",
    "meeting-new",
    "meeting-next",
    "meeting-summary",
    "voice",
    "ocr",
    "book-quote",
    "weekly-review",
    "learned-this-month",
    "map-argument",
    "claims",
    "spelling",
    "link-file",
    "capture",
    "repair-images",
    "map-of-contents",
  ],
  Organise: [
    "rename",
    "split-note",
    "bibliography",
    "untick-all",
    "drop-ticked",
    "delete",
    "move",
    "tasks",
    "decisions",
    "calendar",
    "ask",
    "import",
    "open-file",
    "open-pdf",
    "canvas-new",
    "recently-deleted",
    "versions",
    "storage",
    "deleted",
    "freshness",
    "contradictions",
    "glossary",
    "glossary-underlines",
    "mind",
    "resurface",
    "lineage",
    "save-pdf",
    "bookmarklet",
    "following",
    "borrow",
  ],
  Study: [
    "flashcards",
    "flashcards-study",
    "flashcards-note",
    "hide-parts",
    "exam",
    "explain-back",
    "citations",
  ],
  Share: [
    "export",
    "read-link",
    "present",
    "publish",
    "save-file-as",
    "review",
    "suggestions",
    "share",
  ],
  Advanced: [
    "lock",
    "encrypt",
    "encrypt-for-people",
    "lock-encrypted",
    "change-passphrase",
    "decrypt",
    "erase-local",
    "ai-receipts",
    "if-i-stop-writing",
    "history",
    "replay",
    "blame",
    "then-and-now",
    "try-rewrite",
    "compare-experiment",
    "time-machine",
    "notebook-replay",
    "keep-document-text",
    "document-versions",
  ],
};

const GROUP_OF = new Map(
  Object.entries(GROUPS).flatMap(([group, ids]) => ids.map((id) => [id, group] as const)),
);

/** The group a command is listed under. */
export function groupFor(command: Pick<Command, "id" | "group">): string {
  if (command.id.startsWith("canvas:")) return "Go to";
  return GROUP_OF.get(command.id) ?? (command.group === "Notes" ? "Organise" : command.group);
}

/** What needs a GitHub notebook, for listing it to people who have none. */
const GITHUB_ONLY: readonly Omit<Command, "run" | "group">[] = [
  {
    id: "publish",
    label: "Publish this note as a page…",
    keywords: "share public url link website",
  },
  { id: "review", label: "Review this note as a pull request", keywords: "suggest feedback" },
  { id: "suggestions", label: "See what other people have suggested", keywords: "review comments" },
  { id: "history", label: "Show this note's history", keywords: "versions diff revisions changes" },
  { id: "replay", label: "Replay how this note was written", keywords: "history watch" },
  { id: "blame", label: "See when each paragraph was written", keywords: "blame who when" },
  { id: "then-and-now", label: "This note, then and now", keywords: "year ago compare past" },
  { id: "try-rewrite", label: "Try a rewrite of this note", keywords: "draft branch experiment" },
  { id: "link-file", label: "Link a file from this repository…", keywords: "code file" },
  { id: "borrow", label: "Borrow a note from another notebook", keywords: "copy fork" },
  { id: "citations", label: "Check my citations against their documents", keywords: "pdf quotes" },
  { id: "time-machine", label: "Show me my notebook as it was on…", keywords: "history past date" },
  { id: "notebook-replay", label: "Replay how my notebook grew", keywords: "history timeline" },
  { id: "encrypt-for-people", label: "Encrypt for people…", keywords: "share secret private team" },
  { id: "if-i-stop-writing", label: "If I stop writing…", keywords: "legacy trusted person" },
  { id: "lounge", label: "Open the Lounge", keywords: "chat talk team people" },
  { id: "capture", label: "Capture a web page as a source…", keywords: "clip web article cite" },
];

/**
 * The full list: grouped, and with what needs GitHub shown as such.
 *
 * Leaving those out made a search for "publish" answer "Nothing matches",
 * which reads as the feature not existing.
 */
export function finishCommands(commands: readonly Command[], needGitHub: () => void): Command[] {
  const present = new Set(commands.map((command) => command.id));
  return [
    ...commands,
    ...GITHUB_ONLY.filter((command) => !present.has(command.id)).map((command) => ({
      ...command,
      group: "Share",
      needs: "Needs GitHub",
      run: needGitHub,
    })),
  ].map((command) => ({ ...command, group: groupFor(command) }));
}

/** How well a command answers what was typed: its name first, its description last. */
function score(command: Command, needle: string): number {
  const label = foldForSearch(command.label);
  const keywords = foldForSearch(command.keywords ?? "").split(/\s+/);
  const words = label.split(/[^\p{L}\p{N}]+/u);
  if (label === needle) return 100;
  if (label.startsWith(needle)) return 90;
  if (words.includes(needle)) return 80;
  if (words.some((word) => word.startsWith(needle))) return 70;
  if (label.includes(needle)) return 60;
  if (keywords.includes(needle)) return 50;
  if (keywords.some((word) => word.startsWith(needle))) return 40;
  if (foldForSearch(command.group).startsWith(needle)) return 30;
  const all = `${label} ${keywords.join(" ")} ${foldForSearch(command.group)} ${foldForSearch(command.hint ?? "")}`;
  return needle.split(/\s+/).every((word) => all.includes(word)) ? 10 : 0;
}

/** The commands for a query, best first. With no query, those worth browsing. */
export function rankCommands(commands: readonly Command[], query: string): Command[] {
  const needle = foldForSearch(query.trim());
  if (!needle) {
    const rank = (group: string) => {
      const index = GROUP_ORDER.indexOf(group);
      return index === -1 ? GROUP_ORDER.length : index;
    };
    return commands
      .filter((command) => !command.searchOnly && !command.needs)
      .sort((a, b) => rank(a.group) - rank(b.group));
  }
  return commands
    .map((command) => ({ command, value: score(command, needle) - (command.needs ? 5 : 0) }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value)
    .map((entry) => entry.command);
}
