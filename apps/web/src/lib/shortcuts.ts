/**
 * Shortcuts people choose for themselves: a key combination for any command.
 *
 * Kept on this device, because a keyboard belongs to a device. Written as
 * `mod+shift+J`, where mod is ⌘ on a Mac and Ctrl elsewhere.
 */
export interface Shortcut {
  keys: string;
  command: string;
}

const KEY = "forkleaf:shortcuts";

/** What browsers keep for themselves, or would close, reload or inspect with. */
const TAKEN = new Set(
  [..."ABCIJNPQRTVWZ"]
    .map((key) => `mod+shift+${key}`)
    .concat([..."IJUC"].map((key) => `mod+alt+${key}`)),
);

type Press = Pick<
  KeyboardEvent,
  "key" | "code" | "metaKey" | "ctrlKey" | "altKey" | "shiftKey" | "getModifierState"
>;

/** The combination being pressed, or null when it is not one of ours to use. */
export function keysOf(event: Press): string | null {
  if (!(event.metaKey || event.ctrlKey) || !(event.altKey || event.shiftKey)) return null;
  // AltGr reads as Ctrl and Alt together, and types letters on many keyboards.
  if (event.getModifierState("AltGraph")) return null;
  // With ⌥ held a Mac types another letter, so then the key's place decides.
  const letter = /^[a-z0-9]$/i.test(event.key)
    ? event.key.toUpperCase()
    : /^(?:Key|Digit)(.)$/.exec(event.code)?.[1];
  if (!letter) return null;
  return ["mod", event.altKey && "alt", event.shiftKey && "shift", letter]
    .filter(Boolean)
    .join("+");
}

/** Whether a browser would act on it before a page can. */
export const isTaken = (keys: string) => TAKEN.has(keys);

/** As it is printed on the keys. */
export function showKeys(keys: string, mac: boolean): string {
  const parts = keys.split("+");
  if (!mac) {
    const names: Record<string, string> = { mod: "Ctrl", alt: "Alt", shift: "Shift" };
    return parts.map((part) => names[part] ?? part).join("+");
  }
  const signs: Record<string, string> = { mod: "⌘", alt: "⌥", shift: "⇧" };
  return parts.map((part) => signs[part] ?? part).join("");
}

export function readShortcuts(): Shortcut[] {
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(kept)) return [];
    return kept.filter(
      (each): each is Shortcut =>
        typeof each?.keys === "string" && typeof each?.command === "string",
    );
  } catch {
    return [];
  }
}

export function saveShortcuts(shortcuts: readonly Shortcut[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(shortcuts));
  } catch {
    // Nowhere to keep them: they last until the page is closed.
  }
}

/** One combination does one thing, and one command has one combination. */
export function withShortcut(list: readonly Shortcut[], added: Shortcut): Shortcut[] {
  return [
    ...list.filter((each) => each.keys !== added.keys && each.command !== added.command),
    added,
  ];
}
