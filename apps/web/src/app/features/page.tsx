import Link from "@/components/Link";
import { SiteShell } from "@/components/SiteShell";
import { FeatureCatalog } from "@/components/FeatureCatalog";
import { allFeatures } from "@/lib/feature-catalog";

export const metadata = {
  title: "Features",
  description:
    "Everything ForkLeaf does: writing, linking, flashcards, boards, saving from the web, reading papers, diagrams, history and publishing.",
  alternates: { canonical: "/features" },
};

/**
 * Every feature, on a page of its own.
 *
 * The home page shows a dozen highlights; this answers "can it do X?" for all
 * of them. The list itself is data in `lib/feature-catalog`, so it is checked
 * by tests and cannot drift into advertising something that is not built.
 */
export default function FeaturesPage() {
  const total = allFeatures().length;

  return (
    <SiteShell>
      <div className="mx-auto w-full max-w-6xl px-6 pb-24">
        <header className="pb-14 pt-16 sm:pb-20 sm:pt-24">
          <h1 className="max-w-3xl text-balance text-[2.5rem] font-medium leading-[1.05] tracking-[-0.04em] text-[var(--fl-text)] sm:text-[4rem]">
            Everything ForkLeaf does
          </h1>
          <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-[var(--fl-muted)]">
            A notebook of plain Markdown files in your own GitHub repository, with the linking,
            remembering, reading and publishing a real notebook needs. {total} features, each with
            where to find it.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/editor" className="fl-btn fl-btn-primary">
              Open the editor
            </Link>
            <Link href="/docs" className="fl-btn fl-btn-ghost">
              Read the docs
            </Link>
          </div>
        </header>

        <FeatureCatalog />
      </div>
    </SiteShell>
  );
}
