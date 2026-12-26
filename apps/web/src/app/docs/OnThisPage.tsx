"use client";

import { useEffect, useState } from "react";
import { useSectionInView } from "@/hooks/useSectionInView";

/**
 * The headings of the article beside it, with the one being read marked.
 *
 * Read from the page rather than written down a second time: the articles are
 * hand-written components, and a list kept by hand is one that goes stale.
 */
export function OnThisPage({ article }: { article: string }) {
  const [headings, setHeadings] = useState<{ id: string; text: string }[]>([]);
  const current = useSectionInView(headings.map((heading) => heading.id).join(" "));

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const found = document.getElementById(article)?.querySelectorAll<HTMLElement>("h2[id]") ?? [];
      setHeadings([...found].map((heading) => ({ id: heading.id, text: heading.innerText })));
    });
    return () => cancelAnimationFrame(frame);
  }, [article]);

  if (headings.length < 2) return null;

  return (
    <nav aria-label="On this page">
      <p className="mb-2 text-[13px] font-medium text-[var(--fl-text)]">On this page</p>
      <ul className="border-l-[1.5px] border-[var(--fl-border)]">
        {headings.map((heading) => {
          const here = current === heading.id;
          return (
            <li key={heading.id}>
              <a
                href={`#${heading.id}`}
                aria-current={here ? "location" : undefined}
                className={`-ml-[1.5px] block border-l-[1.5px] py-1 pl-3.5 text-[13px] leading-snug transition-colors ${
                  here
                    ? "border-[var(--fl-accent)] text-[var(--fl-text)]"
                    : "border-transparent text-[var(--fl-muted)] hover:text-[var(--fl-text)]"
                }`}
              >
                {heading.text}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
