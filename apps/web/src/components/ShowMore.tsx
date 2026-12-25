"use client";

import { useEffect, useRef, useState } from "react";

/**
 * How many rows of a long list to draw.
 *
 * 1,500 notes in a table were over 12,000 elements, built before the first one
 * could be seen. The list starts with a screenful or two and grows as its end
 * comes near; `reset` starts it over when what is listed changes.
 */
export function useShown(reset: unknown, step = 100): [number, () => void] {
  const [state, setState] = useState({ reset, count: step });
  const count = state.reset === reset ? state.count : step;
  return [count, () => setState({ reset, count: count + step })];
}

/** The end of a list that has more to show: scrolled to, or pressed. */
export function ShowMore({
  shown,
  total,
  onMore,
  what = "",
}: {
  shown: number;
  total: number;
  onMore: () => void;
  what?: string;
}) {
  const end = useRef<HTMLDivElement>(null);
  const more = useRef(onMore);
  useEffect(() => {
    more.current = onMore;
  });

  const done = shown >= total;
  useEffect(() => {
    if (done || !end.current || typeof IntersectionObserver === "undefined") return;
    const watcher = new IntersectionObserver(
      (entries) => entries.some((entry) => entry.isIntersecting) && more.current(),
      { rootMargin: "400px" },
    );
    watcher.observe(end.current);
    return () => watcher.disconnect();
    // Again after each step: the end may still be in view.
  }, [done, shown]);

  if (done) return null;
  return (
    <div ref={end} className="p-2 text-center">
      <button
        type="button"
        onClick={onMore}
        className="text-[12px] text-[var(--fl-muted)] underline underline-offset-2"
      >
        Show more{what && ` ${what}`} ({total - shown} left)
      </button>
    </div>
  );
}
