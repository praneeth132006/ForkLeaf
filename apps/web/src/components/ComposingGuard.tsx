"use client";

import { useEffect } from "react";

/**
 * Keeps an Enter that picks a word from being an Enter that does something.
 *
 * Japanese, Chinese and Korean are typed through a list of candidates, and
 * Enter takes one. The app saw the same key and opened the result, sent the
 * message or turned the card. Caught here once, on the way down, so that no
 * field has to remember; the editors look after their own text themselves.
 */
export function ComposingGuard() {
  useEffect(() => {
    const guard = (event: KeyboardEvent) => {
      // Safari reports the key that ends a composition as 229, not composing.
      if (!event.isComposing && event.keyCode !== 229) return;
      if (event.target instanceof HTMLElement && event.target.isContentEditable) return;
      event.stopPropagation();
    };
    window.addEventListener("keydown", guard, true);
    return () => window.removeEventListener("keydown", guard, true);
  }, []);

  return null;
}
