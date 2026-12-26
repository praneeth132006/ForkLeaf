import Link from "next/link";
import { ForkLeafMark } from "@/components/Brand";
import { GitHubGlyph } from "@/components/landing/Nav";
import { SiteShell } from "@/components/SiteShell";
import { safeReturnPath } from "@/lib/app-url";
import { githubOAuthConfigured } from "@/lib/session";

export const metadata = {
  title: "Sign in",
  description:
    "Sign in to ForkLeaf with GitHub. Your notes stay as Markdown files in your own repository.",
};

/**
 * Sign in: one button.
 *
 * This page used to be a choice between two permission levels, each with a
 * list of what it covers, what it never does and a caveat — two cards of fine
 * print standing between someone and the thing they came to do. Almost
 * everyone wants their notes in a private repository, so the button asks for
 * that, and GitHub's own screen names the permission before anything is
 * granted.
 *
 * The narrower grant has not gone anywhere: somebody who only keeps public
 * notes can still ask for `public_repo`, from a quiet link under the button,
 * and the documentation explains both. It is an option, not a step.
 */
export default async function SignInPage({
  searchParams,
}: {
  /**
   * `next` is where to return to afterwards, and `expired` says this is a
   * sign-in that interrupted something rather than a first one. Both arrive
   * from the editor, which is the only place that knows either.
   */
  searchParams: Promise<{ next?: string; expired?: string }>;
}) {
  const params = await searchParams;
  const back = safeReturnPath(params.next);
  const expired = params.expired === "1";
  // Appended to both grant links, so whichever level is chosen ends up in the
  // same place. Encoded once, here, rather than in each href.
  const next = back ? `&next=${encodeURIComponent(back)}` : "";

  if (!githubOAuthConfigured()) {
    return (
      <SiteShell>
        <div className="mx-auto w-full max-w-xl px-6 py-24 sm:py-32">
          <h1 className={HEADING}>GitHub sign-in is not set up</h1>
          <p className="mt-5 text-[17px] leading-relaxed text-[var(--fl-muted)]">
            GitHub sign-in is unavailable here, so notes stay on this device. That works — it is the
            whole app, minus syncing.
          </p>
          <Link href={back ?? "/editor"} className="fl-btn fl-btn-primary mt-8">
            Start writing on this device
          </Link>
        </div>
      </SiteShell>
    );
  }

  return (
    <SiteShell>
      <div className="mx-auto grid w-full max-w-6xl items-center gap-x-20 gap-y-14 px-6 py-14 sm:py-20 lg:grid-cols-2">
        <div className="max-w-lg">
          <ForkLeafMark className="h-10 w-10 text-[var(--fl-accent)]" />
          <h1 className={`mt-6 ${HEADING}`}>{expired ? "Sign in again" : "Sign in to ForkLeaf"}</h1>
          <p
            role={expired ? "status" : undefined}
            className="mt-5 text-[17px] leading-relaxed text-[var(--fl-muted)]"
          >
            {expired
              ? "Your sign-in expired, so pushing paused. Nothing was lost — your changes are saved on this device and sync as soon as you are back."
              : "Your notes are Markdown files in a GitHub repository you own."}
          </p>

          <a
            href={`/api/auth/github?access=all${next}`}
            data-place={expired ? "expired" : "sign_in_page"}
            className="fl-btn fl-btn-primary mt-9 w-full !py-4 !text-[16px] sm:w-auto sm:!px-8"
          >
            <GitHubGlyph className="h-[18px] w-[18px]" />
            Continue with GitHub
          </a>

          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[14.5px]">
            <Link href={back ?? "/editor"} className="fl-link">
              Continue without an account
            </Link>
            <a
              href={`/api/auth/github?access=public${next}`}
              data-place={expired ? "expired" : "sign_in_page_public"}
              className="fl-link"
              title="Grants public_repo: ForkLeaf cannot open any private repository"
            >
              Public repositories only
            </a>
          </div>

          <p className="mt-10 max-w-md text-[13.5px] leading-relaxed text-[var(--fl-muted)]">
            ForkLeaf only asks to read and write your repositories — not your email, profile or
            organisations. Revoke it any time on GitHub.{" "}
            <Link href="/docs/signing-in" className="fl-link">
              What it can and cannot do with your account
            </Link>
          </p>
        </div>

        <Steps steps={expired ? AGAIN : FIRST} />
      </div>
    </SiteShell>
  );
}

const HEADING =
  "text-balance text-[2.5rem] font-medium leading-[1.05] tracking-[-0.04em] sm:text-[3.5rem]";

const FIRST = [
  {
    title: "You press Continue",
    text: "GitHub opens, and names the permission before you give it.",
  },
  {
    title: "You pick a repository",
    text: "One you already have, or a new one made for your notes.",
  },
  { title: "You write", text: "Every note saves on this device first, so it is never waiting." },
  {
    title: "It lands in your repository",
    text: "As plain Markdown files, with each change a commit.",
  },
];

const AGAIN = [
  { title: "Your sign-in expired", text: "Pushing to GitHub paused. Writing did not." },
  { title: "Your changes are here", text: "Saved on this device, in the order you made them." },
  { title: "You sign in again", text: "GitHub sends you back to the note you were on." },
  { title: "Everything is pushed", text: "What was waiting becomes commits in your repository." },
];

/**
 * What happens next, as a branch: the first and last steps are on main, and
 * the two between them on a branch that leaves it and is merged back.
 *
 * Every row but the last is the same height (`.fl-steps`, 116px), which is what lets the
 * line be one drawing with its commits level with the words.
 */
function Steps({ steps }: { steps: readonly { title: string; text: string }[] }) {
  return (
    <section aria-label="What happens next" className="fl-plate rounded-3xl p-7 sm:p-12">
      <div className="relative">
        <svg
          width="48"
          height="372"
          viewBox="0 0 48 372"
          fill="none"
          strokeLinecap="round"
          aria-hidden="true"
          className="absolute left-0 top-0"
        >
          <path d="M10 12V360" stroke="var(--fl-plate-text)" strokeWidth="3" />
          <path
            d="M10 40C10 76 38 68 38 104V268C38 304 10 296 10 332"
            stroke="var(--fl-line-c)"
            strokeWidth="3"
          />
          <circle cx="10" cy="12" r="8" fill="var(--fl-plate-text)" />
          {[128, 244].map((y) => (
            <circle
              key={y}
              cx="38"
              cy={y}
              r="6.5"
              fill="var(--fl-plate)"
              stroke="var(--fl-line-c)"
              strokeWidth="3"
            />
          ))}
          <circle cx="10" cy="360" r="8" fill="var(--fl-plate-text)" />
        </svg>
        <ol className="fl-steps text-[var(--fl-plate-text)]">
          {steps.map((step) => (
            <li key={step.title} className="pl-[4.5rem]">
              <h2 className="text-[18px] font-medium leading-6 tracking-[-0.01em]">{step.title}</h2>
              <p className="mt-1 text-[14.5px] leading-snug text-[var(--fl-plate-muted)]">
                {step.text}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
