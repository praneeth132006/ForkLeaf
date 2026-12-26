"use client";

import { useEffect, useState } from "react";

/**
 * Which of a page's sections is being read: the last one whose top has passed
 * under the header. `ids` is a string, joined with spaces, so that a list built
 * during a render does not start the watching again every time.
 */
export function useSectionInView(ids: string): string | null {
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const sections = ids
      .split(" ")
      .map((id) => document.getElementById(id))
      .filter((element) => element !== null);
    let frame = 0;

    const read = () => {
      frame = 0;
      const passed = sections.filter((section) => section.getBoundingClientRect().top < 180);
      const end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      const at = end ? sections.at(-1) : passed.at(-1);
      setCurrent(at?.id ?? null);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(read);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ids]);

  return current;
}
