import Link from "next/link";
import { GITHUB_SIGN_IN_URL } from "@/lib/constants";
import { GitHubGlyph } from "./Nav";
import { ForkTree } from "./ForkTree";

/**
 * The closing ask.
 *
 * Ends the page where it started: the hero's trees, now on the full blue.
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
      <ForkTree
        name="notes"
        className="right-[calc(50%+330px)] top-10 hidden h-[780px] w-[360px] md:block"
      />
      <ForkTree
        name="study"
        className="left-[calc(50%+330px)] top-10 hidden h-[780px] w-[360px] md:block"
      />

      <div className="relative mx-auto w-full max-w-4xl px-6 py-32 text-center lg:py-44">
        <h2 className="mx-auto max-w-3xl text-balance font-serif text-[clamp(2.6rem,6.4vw,5rem)] font-normal leading-[0.97] tracking-[-0.025em] text-[var(--fl-plate-text)]">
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
    </section>
  );
}
