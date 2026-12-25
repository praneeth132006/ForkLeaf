"use client";

import dynamic from "next/dynamic";
import { Suspense, useState, useSyncExternalStore } from "react";
import { analyticsAllowed, onAnalyticsChoice } from "@/lib/analytics-consent";
import { AnalyticsConsent } from "@/components/AnalyticsConsent";

/** Two analytics libraries: most of a page's script, for people who said yes. */
const PageViews = dynamic(() => import("@/components/PageViews").then((mod) => mod.PageViews), {
  ssr: false,
});

/**
 * Mounted once in the root layout. Renders only the question, until answered,
 * and downloads nothing for counting until the answer is yes.
 *
 * `useSearchParams` opts its subtree out of static rendering, so the Suspense
 * boundary is what keeps the rest of the page prerenderable.
 */
export function Analytics() {
  const allowed = useSyncExternalStore(onAnalyticsChoice, analyticsAllowed, () => false);
  // Kept once started, because it is also what stops counting on a change of mind.
  const [started, setStarted] = useState(false);
  if (allowed && !started) setStarted(true);
  return (
    <>
      {started && (
        <Suspense fallback={null}>
          <PageViews />
        </Suspense>
      )}
      <AnalyticsConsent />
    </>
  );
}
