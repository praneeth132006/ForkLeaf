import Link from "next/link";
import { GITHUB_SIGN_IN_URL } from "@/lib/constants";
import { AppPreview } from "./AppPreview";
import { GitHubGlyph } from "./Nav";
import { DesktopDownload } from "./DesktopDownload";
import { SectionLink } from "./SectionLink";

/**
 * The hero.
 *
 * It has to answer three questions before the visitor scrolls, in this order:
 * what is this, why is it different, and what happens if I press the button.
 *
 * 1. The display line makes the claim. It is set in Instrument Serif at a size
 *    that only works because it is short — resist lengthening it.
 * 2. One sentence says what the thing actually is, because "notes you own" is
 *    a promise and not a product.
 * 3. The button says what it costs and what it will ask for, next to itself.
 *    An unpriced button with an OAuth screen behind it is the single most
 *    common reason a developer closes the tab.
 *
 * What is deliberately *not* here is the capability list.
 *
 * Fifteen named capabilities used to sit between the paragraph and the button,
 * on the reasoning that a reader told only "notes in your own repo" would
 * assume they were being offered a text box over an API. The reasoning was
 * right and the remedy was wrong: fifteen pills read as texture rather than as
 * words, so the list that existed to be *read* was the one thing on the page
 * nobody read, and it pushed the button below the fold to do it.
 *
 * The inventory is a section of its own further down, grouped by the job each
 * capability belongs to, where a reader who wants it arrives having already
 * decided to look. Nothing was dropped in the move — the three capabilities
 * that were named only here (running a code block, archiving a web source,
 * line-by-line blame) are named there now.
 *
 * Two more things have since left for the same reason.
 *
 * A row of four chips named the four jobs under the button. The tour's own
 * index, one screen below, names the same four in cards that carry a title,
 * an icon and a count — so the chips were a table of contents for a table of
 * contents, four hundred pixels apart, and the weaker of the two.
 *
 * The walkthrough video sat between the button and the preview, which meant
 * the hero offered a visitor two demonstrations of the same product before it
 * had told them anything, and asked them to pick. The preview is the one that
 * stayed: it plays on its own, it needs no click and no third party, and it
 * is built to be cropped by the fold. The video now opens the tour, where a
 * reader who wants the guided version is already standing.
 *
 * On a laptop or wider screen the copy and the preview sit side by side. Stacked,
 * the hero was 1,200 pixels tall on a 900-pixel screen: a narrow column of copy
 * with empty space either side, then the preview starting two-thirds of the way
 * down. Side by side, the claim, the buttons and the product all fit in the
 * first screen. Below that width there is no room for two columns, so it stacks
 * as before, with less padding.
 */

export function Hero({ githubAvailable }: { githubAvailable: boolean }) {
  return (
    <section className="relative overflow-hidden">
      {/* Ambient field behind the copy. Two layers: a dot grid for texture and a
          wide soft glow for depth, both masked out well before they reach the
          text so nothing competes with the headline. */}
      <div
        aria-hidden="true"
        className="fl-dotgrid pointer-events-none absolute inset-x-0 top-0 h-[720px] opacity-40 [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_10%,transparent_70%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[-260px] h-[560px] w-[1000px] -translate-x-1/2 rounded-full bg-[var(--fl-accent)] opacity-[0.09] blur-[150px]"
      />

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-6 pb-16 pt-12 md:pt-16 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:py-8">
        {/* ── Statement ─────────────────────────────────────────────────── */}
        <div className="fl-rise mx-auto max-w-3xl text-center lg:mx-0 lg:max-w-none lg:text-left">
          {/* The category, stated flatly. A serif headline about ownership is
              evocative and tells you nothing about what you are looking at. */}
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--fl-border)] bg-[var(--fl-surface)] px-3.5 py-1.5 text-[12.5px] text-[var(--fl-muted)]">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--fl-accent)]"
            />
            Markdown notes, in your own GitHub repo
            <span className="hidden sm:inline">· open source</span>
          </p>

          {/* The break is for the centred, single-column layout only. On a
              phone it fought the natural wrap; in the narrower left column
              `text-balance` wraps it better than a fixed break would. */}
          <h1 className="text-balance font-serif text-[2.75rem] font-normal leading-[1.02] tracking-[-0.02em] text-[var(--fl-text)] sm:text-[4rem] sm:leading-[0.98] lg:text-[3.6rem] xl:text-[4.4rem]">
            Notes that outlive
            <br className="hidden sm:inline lg:hidden" /> the app that made them
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-[16px] leading-[1.6] text-[var(--fl-muted)] sm:text-[17px] lg:mx-0 lg:max-w-md">
            Write notes, free, with no account. Connect GitHub when you want them backed up:{" "}
            <em className="not-italic text-[var(--fl-text)]">
              every note is a plain file in a repository you own
            </em>
            , and never stored on our servers.
          </p>

          {/* ── Call to action ──────────────────────────────────────────── */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
            {githubAvailable ? (
              <>
                <Link href="/editor" className="fl-btn fl-btn-primary !rounded-full !px-6 !py-3.5">
                  Start writing
                </Link>
                <a
                  href={GITHUB_SIGN_IN_URL}
                  data-place="hero"
                  className="fl-btn fl-btn-ghost !rounded-full !px-6 !py-3.5"
                >
                  <GitHubGlyph />
                  Continue with GitHub
                </a>
              </>
            ) : (
              <Link href="/editor" className="fl-btn fl-btn-primary !rounded-full !px-6 !py-3.5">
                Start writing
              </Link>
            )}
          </div>

          <p className="mt-4 text-[13px] text-[var(--fl-muted)]">
            {githubAvailable ? (
              <>
                Free forever · No card, no trial ·{" "}
                <SectionLink
                  hash="#ownership"
                  className="underline decoration-[var(--fl-border-strong)] underline-offset-[3px] transition-colors hover:text-[var(--fl-text)]"
                >
                  exactly what GitHub access this asks for
                </SectionLink>
              </>
            ) : (
              <>Free · Opens in your browser · No account needed</>
            )}
          </p>

          {/* The same app in its own window, for people who would rather not
              keep it in a browser tab. */}
          <DesktopDownload className="mt-5 justify-center border-t border-[var(--fl-border)] pt-5 lg:justify-start" />
        </div>

        {/* ── Product ───────────────────────────────────────────────────── */}
        <div className="fl-rise min-w-0 [animation-delay:140ms]">
          <AppPreview />
        </div>
      </div>
    </section>
  );
}
