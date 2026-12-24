"use client";

import { Suspense, useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { track } from "@/lib/firebase/analytics";
import { postHogConsentChanged, postHogIdentify } from "@/lib/posthog";
import { analyticsAllowed, onAnalyticsChoice } from "@/lib/analytics-consent";
import { AnalyticsConsent } from "@/components/AnalyticsConsent";
import { publicQuery } from "@/lib/analytics-privacy";

/**
 * Reports page views to Firebase Analytics and PostHog.
 *
 * The App Router does a client-side navigation between routes, so Firebase's
 * automatic `page_view` collection only ever sees the first URL of a session.
 * Watching the pathname here is what makes /editor show up as a separate screen
 * from the landing page.
 */
function PageViews() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = publicQuery(searchParams.toString());
  const lastPage = useRef<string | null>(null);
  const allowed = useSyncExternalStore(onAnalyticsChoice, analyticsAllowed, () => false);

  // Nothing runs before the visitor agrees, and it stops when they change
  // their mind.
  useEffect(() => {
    postHogConsentChanged();
    if (!allowed) return;

    // Attributed to the GitHub login, which is already public on github.com.
    // Nothing else — no email, no repository names, nothing from the notes.
    void fetch("/api/session")
      .then((response) => (response.ok ? response.json() : null))
      .then((session) => {
        const login = session?.user?.login;
        if (typeof login === "string") postHogIdentify(login);
      })
      .catch(() => {
        /* Analytics is best-effort; a failed read is not worth a retry. */
      });
  }, [allowed]);

  useEffect(() => {
    if (!allowed) return;
    const page = `${pathname}?${query ?? ""}`;
    if (lastPage.current === page) return;
    lastPage.current = page;
    track("page_view", {
      page_path: pathname,
      // Campaign tags only. ForkLeaf's own query strings name notes — the
      // editor is ?note=<path> — and those must not reach analytics.
      page_query: query,
    });
  }, [allowed, pathname, query]);

  return null;
}

/**
 * Mounted once in the root layout. Renders only the question, until answered.
 *
 * `useSearchParams` opts its subtree out of static rendering, so the Suspense
 * boundary is what keeps the rest of the page prerenderable.
 */
export function Analytics() {
  return (
    <>
      <Suspense fallback={null}>
        <PageViews />
      </Suspense>
      <AnalyticsConsent />
    </>
  );
}
