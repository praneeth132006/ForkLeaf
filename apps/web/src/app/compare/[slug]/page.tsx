import Link from "@/components/Link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { JsonLd, breadcrumbLd, faqLd } from "@/components/JsonLd";
import { Branch, Commits, PageHeader, Questions, SectionTitle } from "@/components/page-parts";
import { COMPARISON_ROWS, COMPETITORS, findCompetitor } from "@/lib/comparisons";

/** One page per app — static, since nothing about a comparison is per-request. */
export function generateStaticParams() {
  return COMPETITORS.map((competitor) => ({ slug: competitor.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const competitor = findCompetitor(slug);
  if (!competitor) return {};

  return {
    // Absolute: the title is already written the way people search it, and
    // "· ForkLeaf" after "ForkLeaf vs Obsidian — …" would say it twice.
    title: { absolute: competitor.title },
    description: competitor.description,
    alternates: { canonical: `/compare/${competitor.slug}` },
    openGraph: {
      title: competitor.title,
      description: competitor.description,
      url: `/compare/${competitor.slug}`,
      // A page's own `openGraph` replaces the layout's rather than merging
      // with it, so the share image has to be named again here.
      images: ["/opengraph-image"],
    },
  };
}

/**
 * ForkLeaf against one app.
 *
 * The page somebody lands on from "Obsidian alternative" or "ForkLeaf vs
 * Notion". It answers in the order they are asking: the one-line difference,
 * the rows side by side, when the other app is the better choice, when
 * ForkLeaf is, and how to move — which is the question that decides whether
 * trying it is cheap.
 */
export default async function ComparePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const competitor = findCompetitor(slug);
  if (!competitor) notFound();

  const others = COMPETITORS.filter((other) => other.slug !== competitor.slug);

  return (
    <SiteShell>
      <JsonLd
        data={[
          faqLd(competitor.faq),
          breadcrumbLd([
            ["ForkLeaf", "/"],
            ["Compare", "/compare"],
            [`ForkLeaf vs ${competitor.name}`, `/compare/${competitor.slug}`],
          ]),
        ]}
      />

      <div className="mx-auto w-full max-w-5xl px-6 pb-24">
        <nav aria-label="Breadcrumb" className="-mb-8 pt-10 text-[14px] text-[var(--fl-muted)]">
          <Link href="/compare" className="transition-colors hover:text-[var(--fl-text)]">
            ← All comparisons
          </Link>
        </nav>
        <PageHeader title={`ForkLeaf vs ${competitor.name}`} lead={competitor.verdict}>
          <Link href="/editor" className="fl-btn fl-btn-primary">
            Try it without an account
          </Link>
          <Link href="/docs/importing" className="fl-btn fl-btn-ghost">
            How importing works
          </Link>
        </PageHeader>

        <section aria-label="Which to choose" className="grid gap-x-14 gap-y-12 md:grid-cols-2">
          <Branch
            level="h2"
            line={0}
            title="Choose ForkLeaf if…"
            items={competitor.pickForkLeafIf}
          />
          <Branch
            level="h2"
            line={2}
            title={`Choose ${competitor.name} if…`}
            items={competitor.pickThemIf}
          />
        </section>

        {/* Wide tables scroll inside themselves; the page never scrolls sideways. */}
        <section aria-labelledby="side-by-side" className="mt-28">
          <SectionTitle id="side-by-side">Side by side</SectionTitle>
          <div className="mt-10 overflow-x-auto">
            <table className="fl-stack-table w-full border-collapse sm:min-w-[36rem] text-left text-[15px]">
              <caption className="sr-only">ForkLeaf compared with {competitor.name}</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-52 pb-4 pr-6">
                    <span className="sr-only">Question</span>
                  </th>
                  <th
                    scope="col"
                    className="pb-4 pr-6 text-[16px] font-medium text-[var(--fl-accent)]"
                  >
                    ForkLeaf
                  </th>
                  <th scope="col" className="pb-4 text-[16px] font-medium text-[var(--fl-text)]">
                    {competitor.name}
                  </th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.criterion} className="border-t border-[var(--fl-border)]">
                    <th
                      scope="row"
                      className="py-5 pr-6 align-top font-medium text-[var(--fl-text)]"
                    >
                      {row.criterion}
                    </th>
                    <td
                      data-label="ForkLeaf"
                      className="py-5 pr-6 align-top font-medium leading-relaxed text-[var(--fl-text)]"
                    >
                      {row.cells.ForkLeaf}
                    </td>
                    <td
                      data-label={competitor.name}
                      className="py-5 align-top leading-relaxed text-[var(--fl-muted)]"
                    >
                      {row.cells[competitor.name]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="switching" className="mt-28">
          <SectionTitle id="switching">Moving from {competitor.name}</SectionTitle>
          <div className="mt-10">
            <Commits
              ordered
              line={1}
              items={competitor.switching.map((step) => ({ body: step }))}
            />
          </div>
          <p className="mt-8 max-w-2xl text-[15.5px] leading-relaxed text-[var(--fl-muted)]">
            Nothing is locked in on the way in, either: your notes stay plain Markdown in your own
            repository, so changing your mind later means opening the same folder in something else.
          </p>
        </section>

        <section aria-labelledby="questions" className="mt-28">
          <SectionTitle id="questions">Questions</SectionTitle>
          <div className="mt-8">
            <Questions items={competitor.faq} />
          </div>
        </section>

        <nav aria-label="Other comparisons" className="mt-20">
          <p className="text-[15px] font-medium text-[var(--fl-text)]">Other comparisons</p>
          <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
            {others.map((other) => (
              <li key={other.slug}>
                <Link href={`/compare/${other.slug}`} className="fl-link">
                  ForkLeaf vs {other.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/github-notes" className="fl-link">
                Why keep notes in GitHub
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </SiteShell>
  );
}
