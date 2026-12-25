import { expect, it } from "vitest";
import { isTaken, keysOf, showKeys, withShortcut } from "./shortcuts";

const press = (over: Partial<KeyboardEvent>, altGraph = false) =>
  keysOf({
    key: "j",
    code: "KeyJ",
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    shiftKey: false,
    getModifierState: () => altGraph,
    ...over,
  } as KeyboardEvent);

it("reads a combination, whatever letter ⌥ makes of the key", () => {
  expect(press({ metaKey: true, shiftKey: true, key: "J" })).toBe("mod+shift+J");
  expect(press({ ctrlKey: true, altKey: true, key: "∆" })).toBe("mod+alt+J");
  // A French keyboard prints A where an American one prints Q.
  expect(press({ metaKey: true, shiftKey: true, key: "A", code: "KeyQ" })).toBe("mod+shift+A");
});

it("leaves typing, plain ⌘ keys and AltGr alone", () => {
  expect(press({ shiftKey: true })).toBeNull();
  expect(press({ metaKey: true })).toBeNull();
  expect(press({ ctrlKey: true, altKey: true }, true)).toBeNull();
  expect(press({ metaKey: true, shiftKey: true, key: "Shift", code: "ShiftLeft" })).toBeNull();
});

it("knows what a browser keeps, prints keys, and gives each one job", () => {
  expect(isTaken("mod+shift+T")).toBe(true);
  expect(isTaken("mod+shift+Y")).toBe(false);
  expect(showKeys("mod+alt+J", true)).toBe("⌘⌥J");
  expect(showKeys("mod+alt+J", false)).toBe("Ctrl+Alt+J");
  const list = [
    { keys: "a", command: "one" },
    { keys: "b", command: "two" },
  ];
  expect(withShortcut(list, { keys: "a", command: "two" })).toEqual([
    { keys: "a", command: "two" },
  ]);
});
