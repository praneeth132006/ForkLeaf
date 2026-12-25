"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { track } from "@/lib/firebase/analytics";
import { postHogConsentChanged, postHogIdentify } from "@/lib/posthog";
import { analyticsAllowed, onAnalyticsChoice } from "@/lib/analytics-consent";
import { publicQuery } from "@/lib/analytics-privacy";
import { trackFunnelClick, trackSignInOutcome } from "@/lib/funnel";

/**
 * Reports page views to Firebase Analytics and PostHog.
 *
 * The App Router does a client-side navigation between routes, so Firebase's
 * automatic `page_view` collection only ever sees the first URL of a session.
 * Watching the pathname here is what makes /editor show up as a separate screen
 * from the landing page.
 */
export function PageViews() {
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
        // After identify, so a completed sign-in belongs to the person.
        trackSignInOutcome(typeof login === "string");
      })
      .catch(() => {
        /* Analytics is best-effort; a failed read is not worth a retry. */
      });
  }, [allowed]);

  // Captured on the way down, so a handler that stops the event cannot hide it.
  useEffect(() => {
    if (!allowed) return;
    document.addEventListener("click", trackFunnelClick, true);
    document.addEventListener("auxclick", trackFunnelClick, true);
    return () => {
      document.removeEventListener("click", trackFunnelClick, true);
      document.removeEventListener("auxclick", trackFunnelClick, true);
    };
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
