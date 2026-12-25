import { isFirebaseConfigured } from "./firebase/config";
import { privateMode } from "./private-mode";

/**
 * Whether this visitor has agreed to be counted.
 *
 * Nothing is loaded, sent or stored for analytics until the answer is yes, and
 * a browser that sends Do Not Track or Global Privacy Control has already
 * answered no: it is not asked again.
 */
export type AnalyticsChoice = "yes" | "no" | null;

const KEY = "forkleaf:analytics";
const CHANGED = "forkleaf:analytics-changed";

export function analyticsConfigured(): boolean {
  return (
    isFirebaseConfigured() ||
    Boolean(
      process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() ||
      process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim(),
    )
  );
}

/** True when the browser itself says not to track. */
export function browserRefuses(): boolean {
  if (typeof navigator === "undefined") return false;
  const signals = navigator as Navigator & { globalPrivacyControl?: boolean };
  return signals.doNotTrack === "1" || signals.globalPrivacyControl === true;
}

export function analyticsChoice(): AnalyticsChoice {
  if (browserRefuses()) return "no";
  try {
    const stored = window.localStorage.getItem(KEY);
    return stored === "yes" || stored === "no" ? stored : null;
  } catch {
    // With nowhere to remember an answer there is no yes to act on.
    return "no";
  }
}

export function analyticsAllowed(): boolean {
  return typeof window !== "undefined" && !privateMode() && analyticsChoice() === "yes";
}

export function chooseAnalytics(choice: "yes" | "no"): void {
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    // Not remembered, which reads as no.
  }
  if (choice === "no") forgetVisitor();
  window.dispatchEvent(new Event(CHANGED));
}

export function onAnalyticsChoice(listener: () => void): () => void {
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", listener);
  };
}

/** Removes the identifiers the analytics tools had stored. */
function forgetVisitor(): void {
  try {
    // Which sign-in button was pressed, left by lib/funnel.ts.
    window.sessionStorage.removeItem("forkleaf:sign-in-pending");
  } catch {
    // Nothing can have been left where nothing can be stored.
  }
  const ours = /^(_ga(_|$)|ph_.*_posthog$)/;
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (ours.test(key)) window.localStorage.removeItem(key);
    }
  } catch {
    // Storage is blocked, so there was nothing to remove.
  }
  const host = window.location.hostname;
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=")[0]!.trim();
    if (!ours.test(name)) continue;
    for (const domain of [
      "",
      `; domain=${host}`,
      `; domain=.${host.split(".").slice(-2).join(".")}`,
    ]) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain}`;
    }
  }
}
