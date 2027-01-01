import React from "react";
import Link from "@/components/Link";
import { OnThisPage } from "@/components/OnThisPage";
import { PageHeader } from "@/components/page-parts";
import { SUPPORT_EMAIL } from "@/lib/constants";

/**
 * Where privacy and data requests go — the support address, because it is the
 * same inbox and two addresses that reach one person is a way to be told a
 * problem twice and answer it once.
 */
export const CONTACT_EMAIL = SUPPORT_EMAIL;

/**
 * The date shown on the legal pages.
 *
 * Hardcoded on purpose. Rendering `new Date()` here would make the policy claim
 * it was revised today on every single page load, which is worse than a stale
 * date — it is a false statement about a legal document. Bump it by hand when
 * the text actually changes.
 */
export const LAST_UPDATED = "17 August 2026";

/** Shared frame for the privacy policy and terms: title, date, and back link. */
export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-6xl px-6 pb-24">
      <PageHeader title={title} lead={`Last updated ${LAST_UPDATED}`} />

      <div className="gap-x-16 lg:grid lg:grid-cols-[minmax(0,1fr)_15rem]">
        <article id="legal" className="min-w-0 max-w-3xl">
          {children}

          <nav
            aria-label="Related pages"
            className="mt-16 flex flex-wrap gap-x-6 gap-y-2 border-t border-[var(--fl-border)] pt-6 text-[15px]"
          >
            <Link href="/privacy" className="fl-link">
              Privacy Policy
            </Link>
            <Link href="/terms" className="fl-link">
              Terms &amp; Conditions
            </Link>
            <Link href="/docs" className="fl-link">
              Documentation
            </Link>
          </nav>
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto">
            <OnThisPage article="legal" />
          </div>
        </aside>
      </div>
    </div>
  );
}
