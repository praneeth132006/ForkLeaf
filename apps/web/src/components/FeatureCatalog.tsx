"use client";

import { useMemo, useState, type CSSProperties } from "react";
import Link from "@/components/Link";
import { useSectionInView } from "@/hooks/useSectionInView";
import { branchLine } from "@/lib/branch-lines";
import {
  FEATURE_CATEGORIES,
  allFeatures,
  searchFeatures,
  type Feature,
  type FeatureTag,
} from "@/lib/feature-catalog";

const LINE_OF = new Map(
  FEATURE_CATEGORIES.map((category, index) => [category.id, branchLine(index)] as const),
);

/**
 * The features page's list: every feature, grouped, searchable.
 *
 * Each area is a branch and each feature a commit on it. Rows rather than
 * cards: the question somebody arrives with is usually "can it do X?", and a
 * column of titles answers it at a glance where a wall of boxes does not.
 */
export function FeatureCatalog() {
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<FeatureTag | null>(null);
  const shown = useMemo(() => searchFeatures(query, tag), [query, tag]);
  const total = allFeatures().length;
  const count = allFeatures(shown).length;
  const inView = useSectionInView(shown.map((category) => category.id).join(" "));

  return (
    <div className="gap-x-16 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="hidden lg:block">
        <nav aria-label="Categories" className="sticky top-28">
          <p className="flex items-center gap-2.5 text-[14.5px] font-semibold text-[var(--fl-text)]">
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 rounded-full border-2 border-[var(--fl-accent)] bg-[var(--fl-accent)]"
            />
            All features
          </p>
          <div className="pl-[6px] pt-2 [--fl-stem:0.875rem]">
            <ul className="fl-twigs">
              {FEATURE_CATEGORIES.map((category) => {
                const here = inView === category.id;
                const found = shown.find((item) => item.id === category.id)?.features.length ?? 0;
                return (
                  <li key={category.id} data-along={here ? "" : undefined}>
                    <a
                      href={`#${category.id}`}
                      aria-current={here ? "location" : undefined}
                      className={`flex h-8 items-center gap-2 rounded-lg pl-1.5 pr-2 text-[14px] transition-colors hover:text-[var(--fl-text)] ${
                        here ? "font-medium text-[var(--fl-text)]" : "text-[var(--fl-muted)]"
                      } ${found === 0 ? "opacity-45" : ""}`}
                    >
                      <span className="min-w-0 flex-1 truncate">{category.title}</span>
                      <span className="text-[12.5px] tabular-nums text-[var(--fl-muted)]">
                        {found}
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>
      </aside>

      <div className="min-w-0">
        <div className="sticky top-[61px] z-30 -mx-6 bg-[var(--fl-bg)]/90 px-6 py-3 backdrop-blur-xl">
          <div className="relative">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Can it…?"
              aria-label="Search features"
              className="h-14 w-full rounded-2xl border border-[var(--fl-field)] bg-[var(--fl-surface)] pl-5 pr-24 text-[16px] text-[var(--fl-text)] outline-none focus:border-[var(--fl-accent)] focus:ring-2 focus:ring-[var(--fl-accent-soft)]"
            />
            <button
              type="button"
              aria-pressed={tag === "new"}
              onClick={() => setTag((current) => (current === "new" ? null : "new"))}
              className={`absolute right-2.5 top-1/2 -translate-y-1/2 rounded-xl px-4 py-2 text-[14px] font-medium transition-colors ${
                tag === "new"
                  ? "bg-[var(--fl-accent)] text-[var(--fl-accent-contrast)]"
                  : "bg-[var(--fl-elevated)] text-[var(--fl-text)]"
              }`}
            >
              New
            </button>
          </div>
          {/* The rail, on a screen with no room for one. */}
          <nav
            aria-label="Jump to a category"
            className="-mx-6 mt-2 flex gap-1 overflow-x-auto whitespace-nowrap px-6 lg:hidden"
          >
            {shown.map((category) => (
              <a
                key={category.id}
                href={`#${category.id}`}
                className={`rounded-lg px-2.5 py-1.5 text-[13.5px] ${
                  inView === category.id
                    ? "bg-[var(--fl-elevated)] text-[var(--fl-text)]"
                    : "text-[var(--fl-muted)]"
                }`}
              >
                {category.title}
              </a>
            ))}
          </nav>
        </div>
        <p role="status" className="mt-1 text-[13px] text-[var(--fl-muted)]">
          {count === total ? `${total} features` : `${count} of ${total} features`}
        </p>

        {shown.length === 0 && (
          <p className="py-20 text-[17px] text-[var(--fl-muted)]">
            Nothing matches that yet.{" "}
            <Link href="/support" className="fl-link">
              Tell us what you were looking for
            </Link>
            .
          </p>
        )}

        {shown.map((category) => (
          <section
            key={category.id}
            id={category.id}
            className="scroll-mt-24 pt-12"
            style={{ "--branch": LINE_OF.get(category.id) } as CSSProperties}
          >
            <h2 className="text-[1.75rem] font-medium leading-tight tracking-[-0.03em] text-[var(--fl-text)] sm:text-[2.25rem]">
              {category.title}
            </h2>
            <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-[var(--fl-muted)]">
              {category.blurb}
            </p>
            <ul className="fl-commits mt-7">
              {category.features.map((feature) => (
                <FeatureRow key={feature.id} feature={feature} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function FeatureRow({ feature }: { feature: Feature }) {
  const fresh = feature.tags?.includes("new");
  return (
    <li
      id={feature.id}
      data-new={fresh ? "" : undefined}
      className="grid scroll-mt-32 gap-x-10 gap-y-2 pb-8 pl-9 md:grid-cols-[minmax(0,1fr)_15rem]"
    >
      <div>
        <h3 className="text-[17px] font-medium leading-6 tracking-[-0.01em] text-[var(--fl-text)]">
          {feature.title}
        </h3>
        <p className="mt-1 max-w-xl text-[15px] leading-relaxed text-[var(--fl-muted)]">
          {feature.summary}
        </p>
        {(fresh || feature.docs || feature.tags?.includes("github")) && (
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--fl-muted)]">
            {fresh && <span className="font-medium text-[var(--fl-accent)]">New</span>}
            {feature.tags?.includes("github") && <span>Needs a GitHub repository</span>}
            {feature.docs && (
              <Link href={feature.docs} className="fl-link">
                Step-by-step setup
              </Link>
            )}
          </p>
        )}
      </div>
      <p className="text-[13.5px] leading-relaxed text-[var(--fl-text)] md:pt-0.5">
        <span className="sr-only">How: </span>
        <span>{feature.how}</span>
      </p>
    </li>
  );
}
