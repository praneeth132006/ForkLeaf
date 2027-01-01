import Link from "@/components/Link";
import type { CSSProperties } from "react";
import { branchLine } from "@/lib/branch-lines";
import { DOC_SECTIONS } from "./nav";

export const metadata = {
  title: "Documentation",
  description:
    "Everything about ForkLeaf: writing, diagrams, GitHub sync, conflicts, exports, plans and security.",
  alternates: { canonical: "/docs" },
};

export default function DocsIndex() {
  return (
    <div>
      <h1 className="text-balance text-[2.5rem] font-medium leading-[1.05] tracking-[-0.04em] text-[var(--fl-text)] sm:text-[3.5rem]">
        Everything ForkLeaf does, and how
      </h1>
      <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-[var(--fl-muted)]">
        ForkLeaf is a Markdown editor whose storage is a GitHub repository you own. These pages
        cover how to use it, how it behaves when the network disappears, exactly what it stores
        about you, and how to run your own copy.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/docs/getting-started" className="fl-btn fl-btn-primary">
          Start reading
        </Link>
        <Link href="/editor" className="fl-btn fl-btn-ghost">
          Open the editor
        </Link>
      </div>

      <div className="mt-16 space-y-12">
        {DOC_SECTIONS.map((section, index) => (
          <section
            key={section.title}
            className="fl-doc-section relative"
            style={{ "--branch": branchLine(index) } as CSSProperties}
          >
            <span aria-hidden="true" className="fl-footer-dot !top-[0.4375rem]" />
            <h2 className="pl-8 text-[1.375rem] font-medium leading-7 tracking-[-0.02em] text-[var(--fl-text)]">
              {section.title}
            </h2>
            <div className="pl-[6px] pt-3 [--fl-stem:1.5rem]">
              <ul className="fl-twigs">
                {section.pages.map((page) => (
                  <li key={page.slug}>
                    <Link
                      href={`/docs/${page.slug}`}
                      className="group grid gap-x-8 rounded-lg py-[5px] pl-2 sm:grid-cols-[14rem_minmax(0,1fr)]"
                    >
                      <h3 className="text-[15.5px] font-medium leading-[22px] text-[var(--fl-text)] underline-offset-4 group-hover:underline">
                        {page.title}
                      </h3>
                      <p className="pb-2 text-[14.5px] leading-[22px] text-[var(--fl-muted)]">
                        {page.summary}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
