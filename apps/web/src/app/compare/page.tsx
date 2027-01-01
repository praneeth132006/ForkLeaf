import Link from "@/components/Link";
import { SiteShell } from "@/components/SiteShell";
import { JsonLd, breadcrumbLd } from "@/components/JsonLd";
import { ComparisonBlock } from "@/components/landing/Comparison";
import { AudienceBlock } from "@/components/landing/Positioning";
import { Branch, PageHeader } from "@/components/page-parts";
import { COMPETITORS } from "@/lib/comparisons";

export const metadata = {
  title: { absolute: "ForkLeaf compared with Obsidian, Notion, Evernote and OneNote" },
  description:
    "How ForkLeaf compares with Obsidian, Notion, Evernote and OneNote: where notes live, format, history, sync, offline use and price.",
  alternates: { canonical: "/compare" },
};

/**
 * Every comparison on one page: a card per app for the reader who already
 * knows which one they are leaving, and the full table for the one who does
 * not.
 */
export default function CompareIndex() {
  return (
    <SiteShell>
      <JsonLd
        data={breadcrumbLd([
          ["ForkLeaf", "/"],
          ["Compare", "/compare"],
        ])}
      />
      <div className="mx-auto w-full max-w-6xl px-6 pb-24">
        <PageHeader
          title="ForkLeaf and the apps you already know"
          lead="Every app here can hold your notes. The difference is where they end up: in ForkLeaf, a Markdown file in a GitHub repository with your name on it."
        />

        <ul className="grid gap-x-12 gap-y-12 md:grid-cols-2">
          {COMPETITORS.map((competitor, index) => (
            <li key={competitor.slug}>
              <Branch
                level="h2"
                line={index}
                title={
                  <Link
                    href={`/compare/${competitor.slug}`}
                    className="group underline-offset-4 hover:underline"
                  >
                    ForkLeaf vs {competitor.name}
                    <span aria-hidden="true" className="ml-2 text-[var(--fl-muted)]">
                      →
                    </span>
                  </Link>
                }
                items={competitor.pickForkLeafIf.slice(0, 2)}
              />
            </li>
          ))}
        </ul>

        <ComparisonBlock />
        <AudienceBlock />
      </div>
    </SiteShell>
  );
}
