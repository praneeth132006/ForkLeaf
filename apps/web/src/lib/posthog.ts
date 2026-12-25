"use client";

import posthog from "posthog-js";
import { analyticsAllowed } from "@/lib/analytics-consent";
import { scrubEvent } from "@/lib/analytics-privacy";

/**
 * PostHog, wrapped so call sites never have to care whether it is configured.
 *
 * Sits behind the same `track()` the app already calls, rather than beside it:
 * a second analytics system with its own call sites would drift from the first
 * within a month, and half the events would end up in only one of them.
 *
 * Everything here is a no-op without `NEXT_PUBLIC_POSTHOG_KEY`. That is the
 * normal state for a fork, a local checkout, or a preview deployment, and none
 * of those should log warnings or break because nobody set up analytics.
 */

/** PostHog's own default, correct for most projects. */
const DEFAULT_HOST = "https://us.i.posthog.com";

let started = false;

/**
 * Starts PostHog once, with the collection this app has no business doing
 * turned off.
 *
 * The defaults are built for marketing sites. This one is a text editor that
 * holds people's private notes, and four of those defaults would quietly
 * exfiltrate them:
 *
 *   - `autocapture` records clicks and the text of what was clicked, which
 *     here is the contents of somebody's notes.
 *   - session recording replays the screen, which is worse.
 *   - dead-click capture records clicks that did nothing. It follows a switch
 *     in the PostHog project unless told otherwise here, and that switch was on.
 *   - `capture_pageview` would double-count, because this app already reports
 *     its own page views on route change.
 *
 * A product whose entire pitch is that your notes are yours cannot ship an
 * analytics default that reads them.
 */
export function startPostHog(): void {
  if (started || !analyticsAllowed()) return;

  const key =
    process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() ||
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (!key) return;

  try {
    posthog.init(key, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || DEFAULT_HOST,
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: true,
      disable_session_recording: true,
      // Both are switched on from PostHog's side unless refused here, and each
      // loads a script of its own.
      disable_surveys: true,
      capture_dead_clicks: false,
      respect_dnt: true,
      // Masks anything that does get captured by a future default we did not
      // anticipate. Belt and braces, deliberately.
      mask_all_text: true,
      mask_all_element_attributes: true,
      persistence: "localStorage+cookie",
      // Every address PostHog attaches by itself — the current page, the
      // referrer, the landing page — reduced to origin, path and campaign tags,
      // so the notes named in ForkLeaf's own query strings never leave.
      before_send: (event) => scrubEvent(event),
    });
    started = true;
  } catch {
    // A blocked SDK must not break the editor, and a later call may retry.
  }
}

/** True after SDK initialization; network delivery and consent are independent. */
export function postHogReady(): boolean {
  return started;
}

/** Sends one event, if PostHog is configured. */
export function postHogCapture(event: string, properties?: Record<string, unknown>): void {
  startPostHog();
  if (!started || !analyticsAllowed()) return;
  try {
    // Firebase and PostHog use different reserved names for page views.
    posthog.capture(event === "page_view" ? "$pageview" : event, properties);
  } catch {
    // Tracking must never fail the action being measured.
  }
}

/**
 * Ties events to a GitHub login after sign-in.
 *
 * Only the login, which is already public on github.com. No email, no
 * repository names, nothing about what is in the notes.
 */
export function postHogIdentify(login: string): void {
  startPostHog();
  if (!started || !login || !analyticsAllowed()) return;
  try {
    posthog.identify(login);
  } catch {
    // Identity is best-effort, just like event capture.
  }
}

/** Follows a change of mind: stops sending at once, or starts again. */
export function postHogConsentChanged(): void {
  if (!analyticsAllowed()) {
    if (started) posthog.opt_out_capturing();
    return;
  }
  if (started) posthog.opt_in_capturing({ captureEventName: false });
  else startPostHog();
}

/** Forgets the person on sign-out, so the next session is not attributed to them. */
export function postHogReset(): void {
  if (!started) return;
  try {
    posthog.reset();
  } catch {
    // Analytics must not interrupt sign-out.
  }
}
