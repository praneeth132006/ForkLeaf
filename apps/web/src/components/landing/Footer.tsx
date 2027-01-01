import React from "react";
import Link from "@/components/Link";
import { ForkLeafLogo } from "@/components/Brand";
import {
  CONTRIBUTING_URL,
  ISSUES_URL,
  LICENSE_URL,
  REPO_URL,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO,
} from "@/lib/constants";
import { SectionLink } from "./SectionLink";

/**
 * Site footer.
 *
 * Every link here goes somewhere real. The previous version advertised a
 * Twitter, a Discord, a changelog and a community page that did not exist,
 * which is a worse first impression than having fewer links. The changelog
 * does exist now — `/changelog`, rendered from CHANGELOG.md — so it is back.
 *
 * The `#`-prefixed entries are sections of the home page, and this footer is
 * rendered on every page. They go through `SectionLink`, which resolves them
 * against the current path — as bare fragments they silently did nothing from
 * `/terms`, `/privacy` and `/docs`.
 */
const COLUMNS = [
  {
    heading: "Product",
    line: "var(--fl-line-a)",
    links: [
      { label: "Tour", href: "#tour" },
      { label: "Features", href: "/features" },
      { label: "Where it fits", href: "#why" },
      { label: "Compare", href: "/compare" },
      { label: "Notes in GitHub", href: "/github-notes" },
      { label: "Pricing", href: "#pricing" },
      { label: "Changelog", href: "/changelog" },
      { label: "Open the editor", href: "/editor" },
    ],
  },
  {
    heading: "Documentation",
    line: "var(--fl-line-b)",
    links: [
      { label: "All documentation", href: "/docs" },
      { label: "Getting started", href: "/docs/getting-started" },
      { label: "The editor", href: "/docs/editor" },
      { label: "Diagrams", href: "/docs/diagrams" },
      { label: "Keyboard shortcuts", href: "/docs/shortcuts" },
      { label: "Exporting", href: "/docs/export" },
      { label: "AI assistants (MCP)", href: "/docs/mcp" },
      { label: "What it costs", href: "/docs/plans" },
    ],
  },
  {
    heading: "GitHub & your data",
    line: "var(--fl-line-c)",
    links: [
      { label: "Signing in", href: "/docs/signing-in" },
      { label: "Repositories", href: "/docs/repositories" },
      { label: "Syncing & commits", href: "/docs/sync" },
      { label: "Conflicts", href: "/docs/conflicts" },
      { label: "Security model", href: "/docs/security" },
      { label: "Your data", href: "/docs/privacy-and-data" },
      { label: "How it works", href: "/docs/how-it-works" },
    ],
  },
  {
    heading: "Help & source",
    line: "var(--fl-line-d)",
    links: [
      { label: "Getting help", href: "/support" },
      { label: "Troubleshooting", href: "/docs/troubleshooting" },
      { label: "FAQ", href: "/docs/faq" },
      { label: "Email support", href: SUPPORT_MAILTO },
      { label: "Report a bug", href: ISSUES_URL },
      { label: "Source", href: REPO_URL },
      { label: "Contributing", href: CONTRIBUTING_URL },
    ],
  },
] as const;

/**
 * Drawn as the rest of the app is: one line across, a branch down from it for
 * each group, and every link a commit on its branch.
 */
export function Footer() {
  return (
    <footer className="border-t border-[var(--fl-border)] bg-[var(--fl-bg)] text-[var(--fl-text)]">
      <div className="mx-auto w-full max-w-6xl px-6 pb-8 pt-16 sm:pt-20">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div>
            <ForkLeafLogo textClassName="text-[1.0625rem]" />
            <p className="mt-5 max-w-xl text-balance text-[1.75rem] font-medium leading-[1.15] tracking-[-0.03em] sm:text-[2.25rem]">
              Your notes are in your repository, not ours.
            </p>
          </div>
          <p className="max-w-xs text-[14px] leading-relaxed text-[var(--fl-muted)]">
            A Markdown editor that keeps your notes as plain files in your own GitHub repository.
            Local-first, open source, no lock-in.
          </p>
        </div>

        <div className="fl-footer-tree mt-14 grid grid-cols-1 gap-x-4 gap-y-10 min-[360px]:grid-cols-2 sm:gap-x-8 lg:grid-cols-4 lg:gap-x-0">
          {COLUMNS.map((column) => (
            <nav
              key={column.heading}
              aria-label={column.heading}
              style={{ "--branch": column.line } as React.CSSProperties}
            >
              <span aria-hidden="true" className="fl-footer-dot" />
              <h2 className="pl-7 text-[15px] font-semibold">{column.heading}</h2>
              <div className="pl-[7px] pt-2">
                <ul className="fl-twigs">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      <FooterLink href={link.href}>{link.label}</FooterLink>
                    </li>
                  ))}
                </ul>
              </div>
            </nav>
          ))}
        </div>

        <div className="mt-16 flex flex-col gap-x-6 gap-y-2 text-[13px] text-[var(--fl-muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ForkLeaf</p>
          <div className="-mx-1.5 flex flex-wrap items-center gap-x-4">
            <FooterLink href="/privacy">Privacy Policy</FooterLink>
            <FooterLink href="/terms">Terms & Conditions</FooterLink>
            <FooterLink href={LICENSE_URL}>Licence (Apache-2.0)</FooterLink>
            <FooterLink href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</FooterLink>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  // Two rem tall, which is a row of the branch it hangs from and enough to press.
  const className =
    "block w-fit rounded-md py-[5px] pl-1.5 pr-2 text-[14px] leading-[22px] text-[var(--fl-muted)] transition-colors hover:text-[var(--fl-text)]";

  // A section of the home page, which may not be the page we are on.
  if (href.startsWith("#")) {
    return (
      <SectionLink hash={href} className={className}>
        {children}
      </SectionLink>
    );
  }

  // A mail client is not a tab, so `target="_blank"` would open an empty one
  // beside the compose window and leave it there.
  if (href.startsWith("mailto:")) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  }

  // App routes stay internal; everything else is the repository on github.com
  // and should open in its own tab.
  if (href.startsWith("/")) {
    return (
      <Link href={href} className={className}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} target="_blank" rel="noreferrer" className={className}>
      {children}
    </a>
  );
}
