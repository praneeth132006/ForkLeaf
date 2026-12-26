import type { CSSProperties, ReactNode } from "react";
import { branchLine } from "@/lib/branch-lines";

/**
 * The pieces the site's plainer pages are made of, so that a comparison, the
 * support page and the changelog read as one site with the home page.
 */

/** The top of a page: what it is, in a sentence, and what to do about it. */
export function PageHeader({
  title,
  lead,
  children,
}: {
  title: ReactNode;
  lead?: ReactNode;
  /** Buttons. */
  children?: ReactNode;
}) {
  return (
    <header className="pb-16 pt-16 sm:pb-20 sm:pt-24">
      <h1 className="max-w-4xl text-balance text-[2.5rem] font-medium leading-[1.05] tracking-[-0.04em] text-[var(--fl-text)] sm:text-[4rem]">
        {title}
      </h1>
      {lead && (
        <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-[var(--fl-muted)]">{lead}</p>
      )}
      {children && <div className="mt-8 flex flex-wrap gap-3">{children}</div>}
    </header>
  );
}

export function SectionTitle({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2
      {...(id ? { id } : {})}
      className="scroll-mt-24 text-balance text-[1.75rem] font-medium leading-[1.1] tracking-[-0.03em] text-[var(--fl-text)] sm:text-[2.25rem]"
    >
      {children}
    </h2>
  );
}

/** A named branch with short lines hanging off it. */
export function Branch({
  title,
  line,
  items,
  level = "h3",
}: {
  title: ReactNode;
  /** Which of the branch colours, counted from nought. */
  line: number;
  items: readonly string[];
  level?: "h2" | "h3";
}) {
  const Heading = level;
  return (
    <div
      className="fl-doc-section relative"
      style={{ "--branch": branchLine(line) } as CSSProperties}
    >
      <span aria-hidden="true" className="fl-footer-dot !top-[0.4375rem]" />
      <Heading className="pl-8 text-[1.375rem] font-medium leading-7 tracking-[-0.02em] text-[var(--fl-text)]">
        {title}
      </Heading>
      <div className="pl-[6px] pt-3 [--fl-stem:1.5rem]">
        <ul className="fl-twigs">
          {items.map((item) => (
            <li key={item}>
              <p className="pb-3 pl-2 pt-1 text-[15.5px] leading-6 text-[var(--fl-muted)]">
                {item}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Points in order, each a commit on one line: the name of it, then the detail. */
export function Commits({
  line,
  items,
  ordered = false,
}: {
  line: number;
  items: readonly { title?: string; body: ReactNode }[];
  ordered?: boolean;
}) {
  const List = ordered ? "ol" : "ul";
  return (
    <List className="fl-commits" style={{ "--branch": branchLine(line) } as CSSProperties}>
      {items.map((item, index) => (
        <li
          key={item.title ?? index}
          className={`pb-8 pl-9 last:pb-0 ${
            item.title ? "grid gap-x-10 gap-y-1 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]" : ""
          }`}
        >
          {item.title && (
            <h3 className="text-[17px] font-medium leading-6 tracking-[-0.01em] text-[var(--fl-text)]">
              {item.title}
            </h3>
          )}
          <div className="max-w-2xl text-[15.5px] leading-6 text-[var(--fl-muted)]">
            {item.body}
          </div>
        </li>
      ))}
    </List>
  );
}

/** Questions that open where they are, between hairlines. */
export function Questions({ items }: { items: readonly { q: string; a: string }[] }) {
  return (
    <div className="border-t border-[var(--fl-border)]">
      {items.map((item) => (
        <details key={item.q} className="group border-b border-[var(--fl-border)] py-5">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[1.1875rem] font-medium leading-snug tracking-[-0.015em] text-[var(--fl-text)] transition-colors hover:text-[var(--fl-accent)] [&::-webkit-details-marker]:hidden">
            {item.q}
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="mt-1.5 h-3.5 w-3.5 shrink-0 text-[var(--fl-muted)] transition-transform duration-200 group-open:rotate-45"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            >
              <path d="M8 3v10M3 8h10" />
            </svg>
          </summary>
          <p className="mt-3 max-w-2xl text-[15.5px] leading-[1.65] text-[var(--fl-muted)]">
            {item.a}
          </p>
        </details>
      ))}
    </div>
  );
}
