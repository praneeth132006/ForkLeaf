import type { Command } from "@/components/CommandPalette";

/** Menus with only what writing needs. Searching by name still finds the rest. */
const KEY = "forkleaf:simple-mode";
const CHANGED = "forkleaf:simple-mode-changed";

export function simpleMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function setSimpleMode(on: boolean): void {
  try {
    if (on) window.localStorage.setItem(KEY, "on");
    else window.localStorage.removeItem(KEY);
  } catch {
    // Nowhere to keep it.
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function onSimpleMode(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}

const EVERYDAY = new Set([
  "new-note",
  "today",
  "rename",
  "move",
  "delete",
  "tasks",
  "calendar",
  "import",
  "open-file",
  "recently-deleted",
  "versions",
  "storage",
  "untick-all",
  "drop-ticked",
  "export",
  "focus",
  "lecture",
  "theme",
  "settings",
  "help",
]);

export function simpler(commands: readonly Command[]): Command[] {
  return commands.map((command) =>
    EVERYDAY.has(command.id) ? command : { ...command, searchOnly: true },
  );
}
