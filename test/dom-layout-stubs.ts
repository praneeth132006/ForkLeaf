import { afterAll } from "vitest";

/**
 * Layout methods jsdom leaves off `Range`.
 *
 * jsdom does no layout, and unlike `Element` its `Range` does not even carry
 * the methods that would report an empty box. ProseMirror measures a text
 * selection with exactly those, and Tiptap's bubble menu now does so as soon as
 * it is created — so any test that selected text in the real editor threw
 * before it could assert anything. An empty box is what jsdom reports for an
 * element, so a range reports the same.
 *
 * Only ever filled in, never replaced, and a no-op in the node environment,
 * where there is no `Range` at all.
 */
if (typeof Range !== "undefined") {
  const empty = () => new DOMRect(0, 0, 0, 0);

  if (!Range.prototype.getBoundingClientRect) {
    Range.prototype.getBoundingClientRect = empty;
  }
  if (!Range.prototype.getClientRects) {
    Range.prototype.getClientRects = () =>
      Object.assign([] as DOMRect[], { item: () => null }) as unknown as DOMRectList;
  }
}

/**
 * Lets the editor finish closing before its page is taken away.
 *
 * Tiptap destroys an unmounted editor on a timer rather than at once, and
 * ProseMirror reads the last changes to the page on another, 20ms later. After
 * the last test in a file nothing waited for either, so on a slow machine the
 * page could be gone first: every test passed, and the run failed on "window is
 * not defined".
 *
 * Timers fire in the order they are due, so one set after those and due later
 * comes after them however slow the machine is. The real `setTimeout` is kept
 * here because a test may have left a fake one in its place.
 */
if (typeof window !== "undefined") {
  const later = globalThis.setTimeout;
  afterAll(() => new Promise<void>((done) => void later(done, 50)));
}
