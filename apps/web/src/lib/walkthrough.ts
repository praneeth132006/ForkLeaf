import type { Workspace } from "@forkleaf/types";

/** Remembered per browser, like the theme: a tour seen once stays seen. */
const SEEN_KEY = "forkleaf:walkthrough";
const DAY_MS = 86_400_000;

export interface WalkthroughStep {
  /** The `data-tour` name of the control it points at; none for a plain card. */
  target?: string;
  /** Worth saying even when its control is not there yet. Shown as a plain card. */
  always?: boolean;
  title: string;
  body: string;
}

/**
 * The tour, in the order somebody would use things.
 *
 * Short on purpose: each step is one control that is hard to guess at, and the
 * rest is found from "All tools" and Help, which are both on it.
 */
export function walkthroughSteps({
  local,
  touch = false,
}: {
  local: boolean;
  /** A phone or tablet, with no right button and no ⌘ key. */
  touch?: boolean;
}): WalkthroughStep[] {
  return [
    {
      title: "Welcome to ForkLeaf",
      body: local
        ? "Write notes, free, with no account. They are saved on this device as you type, and you can back them up to GitHub later. Here is a one-minute look around."
        : "Your notes are plain Markdown files in your own GitHub repository. Here is a one-minute look around.",
    },
    {
      target: "new-note",
      title: "Start a note",
      body: "Give it a name and pick a folder. Type a slash in the name to make a new folder on the way.",
    },
    {
      target: "files",
      title: "Your notes and folders",
      body: touch
        ? "Tap a note to open it. The ⋯ beside a note or folder renames, moves, pins or deletes it."
        : "Drag to move things. Right-click a note or folder to rename, pin, publish or delete it.",
    },
    {
      target: "writing",
      title: "Write, and press / for the rest",
      body: "Type / on an empty line for headings, tables, images, diagrams, flashcards and more. Paste a screenshot and it is saved with the note.",
    },
    {
      // The switch appears once a note is open, and a newcomer has none.
      target: "modes",
      always: true,
      title: "Three views of one file",
      body: "With a note open, choose how to see it. Rich text formats as you type. Split shows the Markdown beside a preview. Source is only the Markdown.",
    },
    {
      target: "search",
      always: true,
      title: "Find anything",
      body: touch
        ? "Tap here to open any note or run any command by typing part of its name."
        : "Press ⌘K, or Ctrl K, to open any note or run any command by typing part of its name.",
    },
    {
      target: "tools",
      title: "Every tool in one place",
      body: "Read PDFs beside a note, study flashcards, check links, publish a page, see older versions, and more.",
    },
    {
      target: "assistant",
      title: "Ask about your notes",
      body: "The assistant answers from the note you have open, using the AI provider you choose.",
    },
    {
      target: "sync",
      title: "Know what is saved",
      body: local
        ? "This bar shows that your notes are on this device. Sign in with GitHub to back them up and open them anywhere."
        : "This bar shows what is saved on this device and what has reached GitHub. You can keep writing offline, and changes are sent when you are back.",
    },
    {
      target: "help",
      title: "That is the tour",
      body: "Help, under ⋯, has the guides and shortcuts, and can show you this again. The theme is there too.",
    },
  ];
}

export function walkthroughSeen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) !== null;
  } catch {
    // Storage is blocked, so "seen" could never be kept. Better no tour than
    // the same one on every visit.
    return true;
  }
}

export function markWalkthroughSeen(): void {
  try {
    window.localStorage.setItem(SEEN_KEY, "done");
  } catch {
    // As above.
  }
}

/**
 * Whether this person is new here, rather than new to the tour.
 *
 * The tour arrived after a lot of people did. Anybody with a repository
 * connected or a note written before today already knows their way around.
 */
export function isNewcomer(
  workspaces: readonly Workspace[],
  notes: readonly { updatedAt: string | null }[],
  now: number,
): boolean {
  const old = (iso: string | null) => iso !== null && now - Date.parse(iso) > DAY_MS;
  return (
    !workspaces.some((workspace) => !workspace.isLocal && old(workspace.createdAt)) &&
    !notes.some((note) => old(note.updatedAt))
  );
}
