import Link from "@/components/Link";
import { ForkLeafLogo } from "@/components/Brand";
import { REPO_URL } from "@/lib/constants";
import { ThemeToggle } from "./ThemeToggle";
import { SectionLink } from "./SectionLink";
import { MobileNav } from "./MobileNav";
import { NavAccount } from "./NavAccount";

export { GitHubGlyph } from "./GitHubGlyph";

/**
 * Landing navigation.
 *
 * Sticky with a blurred backdrop so the hero's dot grid scrolls under it rather
 * than colliding with the links.
 *
 * The section links go through `SectionLink` because this header is rendered on
 * every page, not just the home page. Written as bare `#features` they did
 * nothing at all from `/terms`, `/privacy` and `/docs` — the fragment resolved
 * against a page that has no such section, so the click only changed the URL.
 */

const SECTIONS = [
  { hash: "#tour", label: "Tour" },
  { hash: "#compare", label: "Compare" },
  { hash: "#pricing", label: "Pricing" },
  { hash: "#support", label: "Support" },
] as const;

export function Nav({ githubAvailable }: { githubAvailable: boolean }) {
  const linkClass = "transition-colors hover:text-[var(--fl-text)]";

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--fl-border)]/70 bg-[var(--fl-bg)]/80 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-3.5">
        <Link href="/" className="shrink-0 text-[var(--fl-text)]">
          <ForkLeafLogo textClassName="text-[1.0625rem]" />
        </Link>

        <nav
          aria-label="Sections"
          className="hidden items-center gap-6 text-sm text-[var(--fl-muted)] lg:flex"
        >
          <SectionLink hash={SECTIONS[0].hash} className={linkClass}>
            {SECTIONS[0].label}
          </SectionLink>
          {/* A page of its own rather than a section of the home page: every
              feature, grouped and searchable, where the home page has room for
              a dozen highlights. */}
          <Link className={linkClass} href="/features">
            Features
          </Link>
          {SECTIONS.slice(1).map((section) => (
            <SectionLink key={section.hash} hash={section.hash} className={linkClass}>
              {section.label}
            </SectionLink>
          ))}
          <Link className={linkClass} href="/docs">
            Docs
          </Link>
          <a className={linkClass} href={REPO_URL} target="_blank" rel="noreferrer">
            GitHub
          </a>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />

          <Link
            href="/editor"
            className="hidden rounded-lg px-3 py-2 text-sm font-medium text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)] sm:block"
          >
            Open editor
          </Link>

          <NavAccount githubAvailable={githubAvailable} />

          {/* Everything the `lg` link list carries, for the widths that do not
              render it. Without this the header below `lg` was a logo, a theme
              switch and a sign-in button — no route to Docs, Features, Pricing
              or Compare short of scrolling the whole page to the footer. */}
          <MobileNav githubAvailable={githubAvailable} />
        </div>
      </div>
    </header>
  );
}
