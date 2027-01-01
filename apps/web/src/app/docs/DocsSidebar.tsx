"use client";

import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { DOC_SECTIONS, findDocPages } from "./nav";

/**
 * Documentation contents: each section a commit, its pages the branches off it.
 *
 * Only the section being read is open. All fifty pages at once is a list nobody
 * reads, and the search above it finds a page faster than scrolling would.
 */
export function DocsSidebar({ id }: { id: string }) {
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(false);
  // What was opened or closed by hand, kept until another page is opened.
  const [turned, setTurned] = useState<{ at: string; sections: Record<string, boolean> }>({
    at: pathname,
    sections: {},
  });
  const sections = turned.at === pathname ? turned.sections : {};
  const searching = query.trim() !== "";
  const found = searching ? findDocPages(query) : DOC_SECTIONS;

  return (
    <div>
      <button
        type="button"
        aria-expanded={shown}
        aria-controls={id}
        onClick={() => setShown((open) => !open)}
        className="flex h-12 w-full items-center justify-between rounded-2xl border border-[var(--fl-border)] px-4 text-[15px] text-[var(--fl-text)] lg:hidden"
      >
        All documentation
        <Chevron open={shown} />
      </button>

      <div id={id} className={`${shown ? "mt-4" : "hidden"} lg:mt-0 lg:block`}>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Find a page"
          aria-label="Find a documentation page"
          className="h-10 w-full rounded-xl border border-[var(--fl-field)] bg-[var(--fl-surface)] px-3.5 text-[14px] text-[var(--fl-text)] outline-none focus:border-[var(--fl-accent)]"
        />

        <nav
          aria-label="Documentation"
          className="mt-5"
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a")) setShown(false);
          }}
        >
          {found.length === 0 && (
            <p role="status" className="text-[14px] text-[var(--fl-muted)]">
              No page matches that.
            </p>
          )}
          <ul className="space-y-1">
            {found.map((section) => {
              const holds = section.pages.some((page) => pathname === `/docs/${page.slug}`);
              const open = searching || (sections[section.title] ?? holds);
              return (
                <li key={section.title}>
                  <button
                    type="button"
                    aria-expanded={open}
                    disabled={searching}
                    onClick={() =>
                      setTurned({ at: pathname, sections: { ...sections, [section.title]: !open } })
                    }
                    className="flex w-full items-center gap-2.5 py-1.5 text-left text-[14px] font-medium text-[var(--fl-text)]"
                  >
                    <span
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${
                        holds
                          ? "border-[var(--fl-accent)] bg-[var(--fl-accent)]"
                          : "border-[var(--fl-border-strong)]"
                      }`}
                    />
                    <span className="flex-1">{section.title}</span>
                    {!searching && <Chevron open={open} />}
                  </button>
                  {open && (
                    <div className="pb-3 pl-[6px] [--fl-stem:0.625rem]">
                      <ul className="fl-twigs">
                        {section.pages.map((page) => {
                          const href = `/docs/${page.slug}`;
                          const active = pathname === href;
                          return (
                            <li key={page.slug} data-along={active ? "" : undefined}>
                              <Link
                                href={href}
                                aria-current={active ? "page" : undefined}
                                className={`block rounded-md py-[5px] pl-1.5 text-[13.5px] leading-[22px] transition-colors hover:text-[var(--fl-text)] ${
                                  active
                                    ? "font-medium text-[var(--fl-text)]"
                                    : "text-[var(--fl-muted)]"
                                }`}
                              >
                                {page.title}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={`h-3.5 w-3.5 shrink-0 text-[var(--fl-muted)] transition-transform ${open ? "rotate-180" : ""}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}
