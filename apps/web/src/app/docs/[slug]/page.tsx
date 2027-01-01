import Link from "@/components/Link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ALL_DOC_PAGES, DOC_SECTIONS, docNeighbours, findDocPage } from "../nav";
import { OnThisPage } from "@/components/OnThisPage";
import { DOC_CONTENT } from "../content";

/** Every documentation page is static — there is nothing per-request about them. */
export function generateStaticParams() {
  return ALL_DOC_PAGES.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = findDocPage(slug);
  if (!page) return {};

  return {
    title: page.title,
    description: page.summary,
    alternates: { canonical: `/docs/${page.slug}` },
  };
}

export default async function DocPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const page = findDocPage(slug);
  const Content = DOC_CONTENT[slug];
  // Both have to exist: a slug in the table of contents with no article is as
  // broken as an article nobody can navigate to.
  if (!page || !Content) notFound();

  const { previous, next } = docNeighbours(slug);

  const section = DOC_SECTIONS.find((item) => item.pages.includes(page));
  const article = `doc-${slug}`;

  return (
    <div className="gap-x-12 xl:grid xl:grid-cols-[minmax(0,1fr)_11rem]">
      <article id={article} className="min-w-0 max-w-2xl">
        <nav aria-label="Breadcrumb" className="mb-4 text-[14px] text-[var(--fl-muted)]">
          <Link href="/docs" className="transition-colors hover:text-[var(--fl-text)]">
            Documentation
          </Link>
          {section && (
            <>
              <span aria-hidden="true" className="mx-1.5">
                /
              </span>
              <span>{section.title}</span>
            </>
          )}
        </nav>

        <h1 className="text-balance text-[2.25rem] font-medium leading-[1.08] tracking-[-0.035em] text-[var(--fl-text)] sm:text-[3rem]">
          {page.title}
        </h1>

        <div className="mt-6">
          <Content />
        </div>

        <nav aria-label="More documentation" className="fl-neighbours mt-20 grid grid-cols-2">
          {previous ? <Neighbour page={previous} label="Previous" /> : <span aria-hidden="true" />}
          {next && <Neighbour page={next} label="Next" />}
        </nav>
      </article>

      <aside className="hidden xl:block">
        <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto">
          <OnThisPage key={article} article={article} />
        </div>
      </aside>
    </div>
  );
}

/** The page before or after this one, as the next commit along the line. */
function Neighbour({ page, label }: { page: { slug: string; title: string }; label: string }) {
  return (
    <Link href={`/docs/${page.slug}`} className="group relative block pr-4 pt-7">
      <span aria-hidden="true" className="fl-footer-dot [--branch:var(--fl-accent)]" />
      <span className="block text-[13px] text-[var(--fl-muted)]">{label}</span>
      <span className="mt-0.5 block text-[16px] font-medium text-[var(--fl-text)] underline-offset-4 group-hover:underline">
        {page.title}
      </span>
    </Link>
  );
}
