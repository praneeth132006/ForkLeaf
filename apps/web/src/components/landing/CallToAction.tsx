import Link from "next/link";
import { GITHUB_SIGN_IN_URL } from "@/lib/constants";
import { GitHubGlyph } from "./Nav";
import { ForkLines } from "./ForkLines";

/**
 * The closing ask.
 *
 * Ends the page where it started: the hero's lines on the full
 * colour, turned round so that the forks come back and join.
 * Every colour comes from the tokens, so it follows the theme and the accent
 * the reader has chosen.
 *
 * The reassurance line under the buttons is doing real work: this is the second
 * time a visitor is being asked to sign in, and the answer to "what am I
 * agreeing to" has to be next to the button, not four sections up.
 */
export function CallToAction({ githubAvailable }: { githubAvailable: boolean }) {
  return (
    <section className="fl-plate relative overflow-hidden">
      <div className="relative mx-auto w-full max-w-4xl px-6 pt-32 text-center lg:pt-44">
        <h2 className="mx-auto max-w-3xl text-balance font-display text-[clamp(2.25rem,5.2vw,4.1rem)] font-medium leading-[1.03] tracking-[-0.045em] text-[var(--fl-plate-text)]">
          Write the first note. It is a commit by the time you look up.
        </h2>

        <p className="mx-auto mt-6 max-w-lg text-[17px] leading-relaxed text-[var(--fl-plate-muted)]">
          Free, open source, and stored in a repository you already own. Nothing to install and
          nothing to migrate off later.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          {githubAvailable && (
            <a
              href={GITHUB_SIGN_IN_URL}
              data-place="closing"
              className="fl-btn fl-btn-on-plate !rounded-full !px-6 !py-3.5"
            >
              <GitHubGlyph />
              Continue with GitHub
            </a>
          )}
          <Link href="/editor" className="fl-btn fl-btn-plate-ghost !rounded-full !px-6 !py-3.5">
            Open the editor
          </Link>
        </div>

        <p className="mt-4 text-[13px] text-[var(--fl-plate-muted)]">
          No card. No trial. Your notes are never stored on our servers.
        </p>
      </div>

      <div className="relative mb-16 h-40 lg:mb-20 lg:h-36">
        <ForkLines name="fork" mirror className="max-md:left-[calc(50%+150px)] max-md:scale-50" />
      </div>
    </section>
  );
}
