"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { GITHUB_SIGN_IN_URL, REPO_URL } from "@/lib/constants";
import { SectionLink } from "./SectionLink";
import { GitHubGlyph } from "./GitHubGlyph";
import { useSignedIn } from "@/hooks/useSignedIn";

/**
 * The navigation for everything narrower than `lg`.
 *
 * There was none. The header's link list is `hidden lg:flex`, "Open editor" is
 * `sm:block`, and nothing replaced either below those widths — so on a phone
 * the header carried a logo, a theme switch and a sign-in button, and that was
 * the whole of it. Docs, Features, Pricing, Compare, Support and the tour were
 * reachable only by scrolling to the footer, which on this page is about ten
 * thousand pixels down. For a developer tool, where a large share of first
 * visits arrive from a phone, that is the most expensive thing on the page.
 *
 * A sheet rather than a dropdown: there are ten destinations plus two actions,
 * which is more than a menu hanging off a button can hold without becoming a
 * scrolling list of its own. The sheet is the full width of the screen, the
 * targets are 44px tall, and the two things somebody is most likely to want —
 * open the editor, sign in — sit at the bottom where a thumb already is.
 *
 * Closing: Escape, the backdrop, the close button, or following any link. The
 * last one matters because most of these are in-page anchors, and a sheet that
 * stays open over the section you just jumped to is a sheet you have to
 * dismiss twice.
 */

const LINKS: { label: string; hash?: string; href?: string; external?: boolean }[] = [
  { label: "Tour", hash: "#tour" },
  { label: "Features", href: "/features" },
  { label: "Compare", hash: "#compare" },
  { label: "Pricing", hash: "#pricing" },
  { label: "Support", hash: "#support" },
  { label: "Docs", href: "/docs" },
  { label: "GitHub", href: REPO_URL, external: true },
];

export function MobileNav({ githubAvailable }: { githubAvailable: boolean }) {
  const signedIn = useSignedIn();
  const pathname = usePathname();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  /**
   * Open, as "opened while on this page".
   *
   * Storing the path the sheet was opened at, rather than a boolean plus an
   * effect that closes it when the path changes, means a route change closes
   * it during render instead of after one — no second pass, and nothing to
   * keep in step. It covers the back button too, which an onClick on each
   * link does not.
   */
  const [openedAt, setOpenedAt] = useState<string | null>(null);
  const open = openedAt !== null && openedAt === pathname;

  const close = useCallback(() => setOpenedAt(null), []);

  /* Escape closes, the page behind does not scroll while it is open —
     otherwise flicking the sheet carries the page with it and the reader
     arrives somewhere they did not choose — and focus moves into the sheet
     and back out again, so the keyboard is never left behind the backdrop.

     The focus return is in the cleanup rather than an effect of its own,
     which is both where it belongs and the only version that does not steal
     focus from the page on first load. */
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };

    const trigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    sheetRef.current?.querySelector<HTMLElement>("a, button")?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      trigger?.focus({ preventScroll: true });
    };
  }, [open, close]);

  const itemClass =
    "flex min-h-[44px] items-center justify-between rounded-lg px-3 text-[15px] text-[var(--fl-text)] transition-colors hover:bg-[var(--fl-elevated)]";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpenedAt((value) => (value === null ? pathname : null))}
        aria-expanded={open}
        aria-controls="fl-mobile-nav"
        aria-label={open ? "Close menu" : "Open menu"}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)] lg:hidden"
      >
        <svg
          viewBox="0 0 16 16"
          aria-hidden="true"
          className="h-[18px] w-[18px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          {open ? <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" /> : <path d="M2 4.5h12M2 8h12M2 11.5h12" />}
        </svg>
      </button>

      {open &&
        createPortal(
          <div className="fixed inset-0 z-40 lg:hidden">
            {/* The backdrop is a button so a tap anywhere outside closes it, and
              so the behaviour exists for a screen reader too rather than being
              a click handler on a div. */}
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={close}
              className="absolute inset-0 bg-[var(--fl-inverse-bg)]/40 backdrop-blur-sm"
            />

            <div
              ref={sheetRef}
              id="fl-mobile-nav"
              className="fl-rise absolute inset-x-0 top-0 max-h-[100dvh] overflow-y-auto border-b border-[var(--fl-border)] bg-[var(--fl-bg)] px-4 pb-5 pt-[4.5rem] shadow-[var(--fl-shadow-lg)]"
            >
              <nav aria-label="Site" className="flex flex-col gap-0.5">
                {LINKS.map((link) =>
                  link.hash ? (
                    <SectionLink
                      key={link.label}
                      hash={link.hash}
                      className={itemClass}
                      onClick={close}
                    >
                      {link.label}
                    </SectionLink>
                  ) : link.external ? (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noreferrer"
                      onClick={close}
                      className={itemClass}
                    >
                      {link.label}
                      <ExternalGlyph />
                    </a>
                  ) : (
                    <Link key={link.label} href={link.href!} onClick={close} className={itemClass}>
                      {link.label}
                    </Link>
                  ),
                )}
              </nav>

              <div className="mt-5 flex flex-col gap-2 border-t border-[var(--fl-border)] pt-5">
                {signedIn ? (
                  <Link
                    href="/dashboard"
                    onClick={close}
                    className="fl-btn fl-btn-primary !min-h-[44px] !w-full"
                  >
                    Dashboard
                  </Link>
                ) : (
                  githubAvailable && (
                    <a
                      href={GITHUB_SIGN_IN_URL}
                      data-place="menu"
                      className="fl-btn fl-btn-primary !min-h-[44px] !w-full"
                    >
                      <GitHubGlyph />
                      Sign in with GitHub
                    </a>
                  )
                )}
                <Link
                  href="/editor"
                  onClick={close}
                  className="fl-btn fl-btn-ghost !min-h-[44px] !w-full"
                >
                  Open the editor
                </Link>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function ExternalGlyph() {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="h-3.5 w-3.5 text-[var(--fl-muted)]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 3.5h6.5V10M12.5 3.5 7 9M12 9.5v2a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h2" />
    </svg>
  );
}
