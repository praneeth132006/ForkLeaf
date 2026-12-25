import Link from "next/link";
import { GITHUB_SIGN_IN_URL } from "@/lib/constants";
import { AppPreview } from "./AppPreview";
import { ForkLines } from "./ForkLines";
import { GitHubGlyph } from "./Nav";
import { DesktopDownload } from "./DesktopDownload";
import { SectionLink } from "./SectionLink";

/**
 * The hero.
 *
 * It has to answer three questions before the visitor scrolls, in this order:
 * what is this, why is it different, and what happens if I press the button.
 *
 * 1. The display line makes the claim. It is set in Hanken Grotesk at a size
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
 * The copy is centred over the preview rather than beside it. Side by side, the
 * preview got seven twelfths of the page, which is too narrow for its sidebar
 * and right-hand panel to appear together, so the product was shown with half
 * of itself missing. Full width shows the whole window. The copy is kept short
 * enough that the headline, the buttons and the top of the preview all fit in
 * the first screen of a laptop, with the fold cropping the preview.
 */

export function Hero({ githubAvailable }: { githubAvailable: boolean }) {
  return (
    <section className="fl-hero relative overflow-hidden">
      <div className="relative mx-auto w-full max-w-6xl px-6 pb-20 pt-14 sm:pt-16">
        {/* ── Statement ─────────────────────────────────────────────────── */}
        <div className="fl-rise mx-auto max-w-[53rem] text-center">
          <h1 className="text-balance font-display text-[clamp(2.5rem,6.7vw,4.9rem)] font-medium leading-[1.02] tracking-[-0.045em] text-[var(--fl-text)]">
            Notes that outlive <br className="hidden sm:inline" />
            the app that made them
          </h1>

          <p className="mx-auto mt-7 max-w-[39rem] text-balance text-[17px] leading-[1.55] text-[var(--fl-muted)] sm:text-[18px]">
            A Markdown notebook that needs no account. Connect GitHub and{" "}
            <span className="text-[var(--fl-text)]">
              every note is a plain file in a repository you own
            </span>
            , never stored on our servers.
          </p>

          {/* ── Call to action ──────────────────────────────────────────── */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/editor" className="fl-btn fl-btn-primary !rounded-full !px-7 !py-3.5">
              Start writing
            </Link>
            {githubAvailable && (
              <a
                href={GITHUB_SIGN_IN_URL}
                data-place="hero"
                className="fl-btn fl-btn-ghost !rounded-full !px-6 !py-3.5"
              >
                <GitHubGlyph />
                Continue with GitHub
              </a>
            )}
          </div>

          <p className="mt-5 text-[13.5px] text-[var(--fl-muted)]">
            {githubAvailable ? (
              <>
                Free and open source ·{" "}
                <SectionLink
                  hash="#ownership"
                  className="underline decoration-[var(--fl-border-strong)] underline-offset-[3px] transition-colors hover:text-[var(--fl-text)]"
                >
                  exactly what GitHub access this asks for
                </SectionLink>
              </>
            ) : (
              <>Free and open source · Opens in your browser</>
            )}
          </p>
        </div>

        {/* The forks rise beside the buttons where there is room, and below them
            where there is not. */}
        <div className="relative h-36 md:h-24">
          <ForkLines name="fork" className="max-md:left-[calc(50%-150px)] max-md:scale-50" />
        </div>

        {/* ── Product ───────────────────────────────────────────────────── */}
        <div className="fl-rise mt-4 min-w-0 [animation-delay:140ms]">
          <AppPreview />
        </div>

        {/* The same app in its own window, for people who would rather not
            keep it in a browser tab. */}
        <DesktopDownload className="mt-8 justify-center text-center" />
      </div>
    </section>
  );
}
