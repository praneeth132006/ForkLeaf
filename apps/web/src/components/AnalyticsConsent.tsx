"use client";

import Link from "@/components/Link";
import { useSyncExternalStore } from "react";
import {
  analyticsChoice,
  analyticsConfigured,
  browserRefuses,
  chooseAnalytics,
  onAnalyticsChoice,
  type AnalyticsChoice,
} from "@/lib/analytics-consent";

/** The choice, or `undefined` on the server, where nobody has been asked. */
function useChoice(): AnalyticsChoice | undefined {
  return useSyncExternalStore<AnalyticsChoice | undefined>(
    onAnalyticsChoice,
    analyticsChoice,
    () => undefined,
  );
}

/**
 * Asks once, in a corner, and waits.
 *
 * Not a wall: everything works before it is answered and after either answer.
 * The two buttons are the same size, because one that is easier to press is not
 * a question.
 */
export function AnalyticsConsent() {
  const choice = useChoice();
  if (choice !== null || !analyticsConfigured()) return null;

  return (
    <section
      aria-label="Usage statistics"
      className="fixed bottom-3 left-3 right-3 z-40 rounded-xl border border-[var(--fl-border)] bg-[var(--fl-surface)] p-3.5 text-[13px] leading-relaxed text-[var(--fl-text)] shadow-[var(--fl-shadow-lg)] sm:right-auto sm:max-w-[340px]"
    >
      <p>
        May ForkLeaf count which features get used? Never what you write or what your notes are
        called.{" "}
        <Link href="/privacy#cookies" className="underline">
          What is counted
        </Link>
      </p>
      <div className="mt-2.5 grid grid-cols-2 gap-2">
        <button type="button" className="fl-btn fl-btn-ghost" onClick={() => chooseAnalytics("no")}>
          No, thanks
        </button>
        <button
          type="button"
          className="fl-btn fl-btn-ghost"
          onClick={() => chooseAnalytics("yes")}
        >
          Yes, that’s fine
        </button>
      </div>
    </section>
  );
}

/** The same choice as a setting, for changing your mind. */
export function AnalyticsSetting() {
  const choice = useChoice();
  if (choice === undefined) return null;
  if (!analyticsConfigured()) {
    return <p>This copy of ForkLeaf has no usage statistics set up, so nothing is counted.</p>;
  }
  if (browserRefuses()) {
    return <p>Your browser asks sites not to track you, so nothing is counted here.</p>;
  }
  return (
    <label className="flex items-start gap-2.5">
      <input
        type="checkbox"
        checked={choice === "yes"}
        onChange={(event) => chooseAnalytics(event.target.checked ? "yes" : "no")}
        className="mt-1 accent-[var(--fl-accent)]"
      />
      <span>Count which features I use. Turning this off also removes the analytics cookies.</span>
    </label>
  );
}
