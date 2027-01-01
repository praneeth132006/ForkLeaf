import type { CSSProperties } from "react";
import Link from "@/components/Link";
import { markdownToHtml } from "@forkleaf/markdown-engine";
import { SiteShell } from "@/components/SiteShell";
import { PageHeader } from "@/components/page-parts";
import { branchLine } from "@/lib/branch-lines";
import { REPO_URL } from "@/lib/constants";
import {
  formatChangelogDate,
  parseChangelog,
  type ChangeKind,
  type ChangelogRelease,
} from "@/lib/changelog";
import { readChangelog } from "@/lib/read-changelog";

export const metadata = {
  title: "Changelog",
  description: "Everything that has changed in ForkLeaf, newest first, day by day.",
  alternates: { canonical: "/changelog" },
};

/** New is what most entries are, so only the others say what they are. */
const KIND_LABEL: Record<Exclude<ChangeKind, "new">, string> = {
  fixed: "Fixed",
  security: "Security",
};

const KIND_STYLE: Record<Exclude<ChangeKind, "new">, string> = {
  fixed: "text-[var(--fl-warn)]",
  security: "text-[var(--fl-danger)]",
};

export default async function ChangelogPage() {
  // An empty Unreleased section is a placeholder for the next change, not news.
  const releases = parseChangelog(await readChangelog()).filter(
    (release) => release.entries.length > 0,
  );
  const total = releases.reduce((sum, release) => sum + release.entries.length, 0);

  return (
    <SiteShell>
      <div className="mx-auto w-full max-w-5xl px-6 pb-24">
        <PageHeader
          title="What changed, and when"
          lead={
            <>
              Every notable change to ForkLeaf, newest first. {total} changes across{" "}
              {releases.length} releases. The same record lives in{" "}
              <a
                href={`${REPO_URL}/blob/main/CHANGELOG.md`}
                target="_blank"
                rel="noreferrer"
                className="fl-link"
              >
                CHANGELOG.md
              </a>
              , and the commit history is the full one.
            </>
          }
        />

        {releases.length === 0 ? (
          <p className="text-[var(--fl-muted)]">The changelog could not be read.</p>
        ) : (
          <ol className="space-y-20">
            {releases.map((release, index) => (
              <Release key={release.label} release={release} line={index} />
            ))}
          </ol>
        )}

        <p className="mt-20 text-[15px] text-[var(--fl-muted)]">
          Looking for what it does rather than what changed?{" "}
          <Link href="/features" className="fl-link">
            Every feature
          </Link>
          .
        </p>
      </div>
    </SiteShell>
  );
}

function Release({ release, line }: { release: ChangelogRelease; line: number }) {
  const id = release.date ?? "unreleased";
  const heading = release.date ? formatChangelogDate(release.date) : "Not yet released";

  return (
    <li id={id} className="grid scroll-mt-24 gap-x-12 gap-y-8 lg:grid-cols-[11rem_minmax(0,1fr)]">
      {/* The day stays beside its changes while they scroll past. */}
      <div className="self-start lg:sticky lg:top-24">
        <h2 className="text-[1.375rem] font-medium leading-6 tracking-[-0.02em] text-[var(--fl-text)]">
          <a href={`#${id}`} className="hover:text-[var(--fl-accent)]">
            {heading}
          </a>
        </h2>
        <p className="mt-1.5 text-[14px] text-[var(--fl-muted)]">
          {release.version && <>v{release.version} · </>}
          {release.entries.length} {release.entries.length === 1 ? "change" : "changes"}
        </p>
      </div>

      <div className="min-w-0">
        {release.intro && (
          <div
            className="fl-changelog-body mb-8"
            dangerouslySetInnerHTML={{ __html: markdownToHtml(release.intro) }}
          />
        )}

        <ul className="fl-commits" style={{ "--branch": branchLine(line) } as CSSProperties}>
          {release.entries.map((entry) => (
            <li key={entry.slug} id={entry.slug} className="scroll-mt-24 pb-9 pl-9 last:pb-0">
              <h3 className="text-[17px] font-medium leading-6 tracking-[-0.01em] text-[var(--fl-text)]">
                <a href={`#${entry.slug}`} className="hover:text-[var(--fl-accent)]">
                  {entry.title.replace(/^Fixed\s+—\s+/i, "")}
                </a>
                {entry.kind !== "new" && (
                  <span className={`ml-2.5 text-[13px] ${KIND_STYLE[entry.kind]}`}>
                    {KIND_LABEL[entry.kind]}
                  </span>
                )}
              </h3>
              {entry.body && (
                <div
                  className="fl-changelog-body mt-1.5 max-w-2xl"
                  // Our own CHANGELOG.md, rendered by the same pipeline as a
                  // note — which sanitises its output.
                  dangerouslySetInnerHTML={{ __html: markdownToHtml(entry.body) }}
                />
              )}
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}
