"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

/** Rows drawn beyond each edge, so a flick of the wheel does not show blank. */
const OVERSCAN = 15;
/** Shorter lists are simply drawn. Below this there is nothing to gain. */
const WINDOW_ABOVE = 200;

/**
 * Which rows of a long list are worth drawing: the ones on screen.
 *
 * A browser lays out and styles every element it is given, seen or not, so a
 * repository with thirty thousand notes open in the sidebar took seconds to
 * appear and made every click after it slow. Every row here is the same
 * height, which makes the arithmetic exact and measuring unnecessary.
 *
 * The list scrolls inside an ancestor it does not own (pinned notes sit above
 * it in the same scroller), so that ancestor is found rather than passed.
 *
 * Null means "draw them all": a short list, or somewhere without layout.
 */
export function useRowWindow(count: number, rowHeight: number) {
  const listRef = useRef<HTMLUListElement | null>(null);
  const [range, setRange] = useState<{ start: number; end: number } | null>(null);
  const long = count > WINDOW_ABOVE;

  const measure = useCallback(() => {
    const list = listRef.current;
    const scroller = list && scrollerOf(list);
    if (!list || !scroller || scroller.clientHeight === 0) return;

    const above = scroller.getBoundingClientRect().top - list.getBoundingClientRect().top;
    const start = Math.max(0, Math.floor(above / rowHeight) - OVERSCAN);
    const end = Math.max(0, Math.ceil((above + scroller.clientHeight) / rowHeight) + OVERSCAN);
    setRange((was) => (was && was.start === start && was.end === end ? was : { start, end }));
  }, [rowHeight]);

  useLayoutEffect(() => {
    if (!long) return;
    const scroller = listRef.current && scrollerOf(listRef.current);
    if (!scroller) return;

    measure();
    scroller.addEventListener("scroll", measure, { passive: true });
    const resized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    resized?.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", measure);
      resized?.disconnect();
    };
  }, [long, measure]);

  /** Scrolls just far enough to show a row, and not at all if it is showing. */
  const reveal = useCallback(
    (index: number) => {
      const list = listRef.current;
      const scroller = list && scrollerOf(list);
      if (!list || !scroller) return;

      const view = scroller.getBoundingClientRect();
      const top = list.getBoundingClientRect().top + index * rowHeight;
      if (top < view.top) scroller.scrollBy({ top: top - view.top });
      else if (top + rowHeight > view.bottom) {
        scroller.scrollBy({ top: top + rowHeight - view.bottom });
      }
    },
    [rowHeight],
  );

  return {
    listRef,
    reveal,
    // Until the first measurement a long list draws its first screenful, never
    // the whole of it: that one frame is the cost this exists to avoid.
    range: long ? (range ?? (canMeasure() ? { start: 0, end: 60 } : null)) : null,
  };
}

/** jsdom has no layout, and there a windowed list would hide rows for ever. */
const canMeasure = () => typeof ResizeObserver !== "undefined";

function scrollerOf(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return null;
}
