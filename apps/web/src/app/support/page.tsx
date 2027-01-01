import Link from "@/components/Link";
import { SiteShell } from "@/components/SiteShell";
import { Commits, PageHeader, SectionTitle } from "@/components/page-parts";
import { A, Code, LI, P, UL } from "@/components/prose";
import { ISSUES_URL, SECURITY_URL, SUPPORT_EMAIL, SUPPORT_MAILTO } from "@/lib/constants";

export const metadata = {
  title: "Support",
  description:
    "How to get help with ForkLeaf: what to try first, where to write, what to include, and how long a reply takes.",
  alternates: { canonical: "/support" },
};

/**
 * The page every "Support" link in the app points at.
 *
 * It exists because "email us" on its own is not support. Somebody writing in
 * is usually stuck, often worried about their writing, and the two things that
 * actually help are said here rather than in a reply two days later: their
 * notes are safe and reachable without us, and here is the handful of facts
 * that make a reply useful instead of a round of questions.
 */
export default function SupportPage() {
  return (
    <SiteShell>
      <div className="mx-auto w-full max-w-5xl px-6 pb-24">
        <PageHeader
          title="Getting help"
          lead="ForkLeaf is built and answered by one person. Write in about anything: a bug, a note that will not sync, a question about your data, or something you wish it did."
        >
          <a href={SUPPORT_MAILTO} className="fl-btn fl-btn-primary">
            Email support
          </a>
          <Link href="/docs/troubleshooting" className="fl-btn fl-btn-ghost">
            Troubleshooting
          </Link>
        </PageHeader>

        <p className="max-w-3xl text-[1.375rem] leading-[1.45] tracking-[-0.015em] text-[var(--fl-text)]">
          Your notes are not trapped while you wait. They are Markdown files in a GitHub repository
          you own, so you can clone it and keep working in any editor that reads text.
        </p>

        <section aria-labelledby="first" className="mt-28">
          <SectionTitle id="first">Things worth trying first</SectionTitle>
          <div className="mt-10">
            <Commits
              line={0}
              items={[
                {
                  title: "You saw an error",
                  body: (
                    <>
                      <Link href="/docs/troubleshooting" className="fl-link">
                        Troubleshooting
                      </Link>{" "}
                      lists the errors people actually hit and what each one means.
                    </>
                  ),
                },
                {
                  title: "Changes are not reaching GitHub",
                  body: "Open the sync status in the editor’s status bar. A failed push says why it failed and what to do about it, and a push that was refused for being too large names the file.",
                },
                {
                  title: "You have been signed out",
                  body: (
                    <>
                      Sign in again from{" "}
                      <Link href="/sign-in" className="fl-link">
                        the sign-in page
                      </Link>
                      . Local notes are untouched by signing out.
                    </>
                  ),
                },
                {
                  title: "A note looks wrong",
                  body: "Its history is on github.com. Every save is a commit, and the previous version is one click away.",
                },
              ]}
            />
          </div>
        </section>

        <section aria-labelledby="where" className="mt-28">
          <SectionTitle id="where">Where to write</SectionTitle>
          <div className="mt-10">
            <Commits
              line={1}
              items={[
                {
                  title: "Email",
                  body: (
                    <div id="email" className="scroll-mt-24">
                      <A href={SUPPORT_MAILTO}>{SUPPORT_EMAIL}</A> is the fastest route for anything
                      about your account, your repository, or something you would rather not post in
                      public. It is the same address the{" "}
                      <Link href="/privacy" className="fl-link">
                        Privacy Policy
                      </Link>{" "}
                      gives for data requests. One person reads it, so a reply usually takes a day
                      or two. If you have not heard back, check your spam or junk folder.
                    </div>
                  ),
                },
                {
                  title: "Bugs and feature requests in public",
                  body: (
                    <div id="public" className="scroll-mt-24">
                      <A href={ISSUES_URL}>GitHub Issues</A> is the better place for anything other
                      people would hit too. It is searchable, others can add to it, and the fix is
                      visible when it lands. ForkLeaf is open source under Apache-2.0, so a pull
                      request is welcome as well.
                    </div>
                  ),
                },
                {
                  title: "Security",
                  body: (
                    <div id="security" className="scroll-mt-24">
                      Please do not open a public issue for a vulnerability. The{" "}
                      <A href={SECURITY_URL}>security policy</A> explains how to report one
                      privately so it can be fixed before it is advertised. Email works too: say
                      “security” in the subject and it will be read first.
                    </div>
                  ),
                },
              ]}
            />
          </div>
        </section>

        <section aria-labelledby="what-to-include" className="mt-28">
          <SectionTitle id="what-to-include">What to include</SectionTitle>
          <div className="mt-6 max-w-3xl">
            <P>
              None of this is required, and one line about what went wrong is a perfectly good
              email. But a report with these in it can usually be answered rather than asked about:
            </P>
            <UL>
              <LI>What you were doing, and what happened instead.</LI>
              <LI>
                Whether the repository is connected to GitHub or the notes are local to that
                browser.
              </LI>
              <LI>
                The exact text of any error the app showed, including anything under a “Details” or
                “Why” link.
              </LI>
              <LI>Your browser and operating system.</LI>
              <LI>
                The note&rsquo;s path if it is about one note: <Code>Fieldwork/soil.md</Code> rather
                than “the soil one”.
              </LI>
            </UL>
            <P>
              Please do not send a GitHub token, a password, or a screenshot with one in it. Nothing
              about a support request needs one, and an address that asks for credentials is one you
              should be suspicious of.
            </P>
          </div>
        </section>

        <section aria-labelledby="cost" className="mt-28">
          <SectionTitle id="cost">What this costs</SectionTitle>
          <div className="mt-6 max-w-3xl">
            <P>
              Nothing. ForkLeaf is free, all of it, with no tiers, and nobody can pay to be answered
              sooner. See{" "}
              <Link href="/docs/plans" className="fl-link">
                what it costs
              </Link>
              .
            </P>
          </div>
        </section>
      </div>
    </SiteShell>
  );
}
