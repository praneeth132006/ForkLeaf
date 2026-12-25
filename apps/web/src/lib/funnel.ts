import { isDesktopTarget } from "@/lib/desktop-download";
import { analyticsAllowed } from "@/lib/analytics-consent";
import { track } from "@/lib/firebase/analytics";

/**
 * The two steps of the funnel that leave the site: signing in and downloading.
 *
 * Both are plain links, drawn mostly by server components, so they are counted
 * by one listener on the document rather than by a handler on each button. A
 * new sign-in button is then counted without anybody remembering to. A link
 * says where on the page it is with `data-place`.
 *
 * Only the link's own destination and that label are read, never its text.
 */

const PENDING_KEY = "forkleaf:sign-in-pending";
/** As long as the server keeps a sign-in open. */
const PENDING_FOR_MS = 30 * 60 * 1000;

/** The codes the sign-in routes send back; anything else in the URL is not ours. */
const FAILURES = new Set([
  "access_denied",
  "invalid_state",
  "missing_code",
  "exchange_failed",
  "oauth_not_configured",
  "too_many_attempts",
]);

/**
 * Counts a sign-in as started, and leaves a note in this tab so its outcome can
 * be counted when GitHub sends the person back.
 *
 * `sessionStorage` rather than a cookie: it stays in the tab, is never sent
 * anywhere, and every cookie ForkLeaf sets is promised to be `httpOnly`.
 * Without a yes to being counted, nothing is left either.
 */
export function trackSignInStarted(place: string): void {
  if (!analyticsAllowed()) return;
  track("github_sign_in_started", { place });
  try {
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify({ place, at: Date.now() }));
  } catch {
    // Without storage the outcome goes uncounted; the sign-in still works.
  }
}

/** The sign-in this tab is waiting on, if there is one. Taken only once. */
function takePending(): { place: string } | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_KEY);
    const pending = JSON.parse(raw) as { place?: unknown; at?: unknown };
    if (typeof pending.place !== "string" || typeof pending.at !== "number") return null;
    return Date.now() - pending.at < PENDING_FOR_MS ? { place: pending.place } : null;
  } catch {
    return null;
  }
}

/** Counts how a sign-in ended, on the first page after it. */
export function trackSignInOutcome(signedIn: boolean): void {
  const reason = new URLSearchParams(window.location.search).get("error");
  if (reason && FAILURES.has(reason)) {
    const pending = takePending();
    if (pending) track("github_sign_in_failed", { ...pending, reason });
    return;
  }
  // Not signed in and no error: they came back some other way, and may yet
  // finish, so the note stays until it is too old to mean anything.
  if (!signedIn) return;
  const pending = takePending();
  if (pending) track("github_sign_in_completed", pending);
}

/** Counts a click on a link that signs in or downloads the desktop app. */
export function trackFunnelClick(event: MouseEvent): void {
  // `auxclick` also fires for the right button, which only opens a menu.
  if (event.button > 1 || !(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>("a[href]");
  if (!link) return;

  const url = new URL(link.href, window.location.href);
  if (url.origin !== window.location.origin) return;

  if (url.pathname === "/api/auth/github") {
    // Switching between accounts is not somebody new signing in.
    if (url.searchParams.get("switch") !== "1") trackSignInStarted(link.dataset.place ?? "other");
    return;
  }

  const target = /^\/download\/([\w-]+)$/.exec(url.pathname)?.[1];
  if (target && isDesktopTarget(target)) track("desktop_download_clicked", { target });
}
