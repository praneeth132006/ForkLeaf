"use client";

import { useEffect, useState } from "react";
import { onReturn, paced } from "@/lib/attention";
import type { ActivityEntry, ActivityNews } from "@/lib/live-activity";

/**
 * A repository's conversations, moments after they happen.
 *
 * Asks the server what is new every few seconds. It used to hold a stream
 * open instead, which kept a server busy for as long as any tab was: on a
 * serverless host, one tab left open all day used more than a month's free
 * allowance. Short questions cost a small fraction of that.
 *
 * Asked only while the tab is visible, unless notifications need it, and less
 * often while nobody is using the page or nothing is being said. Every
 * question names the last thing heard, so nothing is missed in between. "off"
 * means this server has no webhooks (or this reader cannot use them); the
 * conversation hooks then keep asking on a timer, as they always have.
 */

/** While a conversation is going on, or might be. */
export const LIVE_ASK_MS = 10_000;
/** Once nothing has happened for `QUIET_AFTER_MS`. */
export const LIVE_QUIET_MS = 30_000;
export const QUIET_AFTER_MS = 5 * 60_000;
/** For notifications, while the tab is hidden; and after a failure. */
export const LIVE_HIDDEN_MS = 60_000;
/** An answer that has not come by now is not coming. */
const GIVE_UP_MS = 20_000;

/** Answers that asking again will not change. */
const REFUSED = new Set([204, 400, 401, 403, 404]);

export type LiveStatus = "off" | "connecting" | "live";

/** How many recent entries are kept for the hooks that read them. */
const KEEP = 50;

export interface LiveActivity {
  status: LiveStatus;
  /** What has happened since this page opened, oldest first. */
  entries: ActivityEntry[];
}

export function useLiveActivity(
  target: { owner: string; repo: string } | null,
  options: {
    /**
     * Keep asking while the tab is hidden — for notifications, which are
     * for exactly when nobody is looking at the tab.
     */
    whileHidden?: boolean;
  } = {},
): LiveActivity {
  const whileHidden = options.whileHidden ?? false;
  const owner = target?.owner ?? "";
  const repo = target?.repo ?? "";
  const key = target ? `${owner}/${repo}` : null;

  const [state, setState] = useState<{ key: string | null } & LiveActivity>({
    key: null,
    status: "off",
    entries: [],
  });

  useEffect(() => {
    if (key === null) return;

    let lastVersion: number | null = null;
    let lastNews = Date.now();
    let stopped = false;
    let request: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const hidden = () => document.visibilityState === "hidden";

    const setStatus = (status: LiveStatus) =>
      setState((previous) =>
        previous.key === key && previous.status === status
          ? previous
          : { key, status, entries: previous.key === key ? previous.entries : [] },
      );

    const wait = (failed: boolean) => {
      clearTimeout(timer);
      if (stopped || (hidden() && !whileHidden)) return;
      const quiet = Date.now() - lastNews >= QUIET_AFTER_MS;
      const ms = failed || hidden() ? LIVE_HIDDEN_MS : paced(quiet ? LIVE_QUIET_MS : LIVE_ASK_MS);
      timer = setTimeout(() => void ask(), ms);
    };

    const ask = async () => {
      if (stopped || request || (hidden() && !whileHidden)) return;
      clearTimeout(timer);
      const current = new AbortController();
      request = current;
      const giveUp = setTimeout(() => current.abort(), GIVE_UP_MS);
      let failed = false;
      try {
        const params = new URLSearchParams({ owner, repo });
        if (lastVersion !== null) params.set("since", String(lastVersion));
        const response = await fetch(`/api/gh/live?${params.toString()}`, {
          signal: current.signal,
          cache: "no-store",
        });
        if (stopped) return;
        if (REFUSED.has(response.status)) {
          stopped = true;
          setStatus("off");
          return;
        }
        if (!response.ok) throw new Error(`Live updates answered ${response.status}.`);
        const news = (await response.json()) as ActivityNews;
        if (stopped) return;
        lastVersion = news.version;
        if (news.entries.length > 0) {
          lastNews = Date.now();
          setState((previous) => ({
            key,
            status: "live",
            entries: [...(previous.key === key ? previous.entries : []), ...news.entries].slice(
              -KEEP,
            ),
          }));
        } else {
          setStatus("live");
        }
      } catch {
        if (stopped) return;
        failed = true;
        setStatus("connecting");
      } finally {
        clearTimeout(giveUp);
        request = null;
      }
      wait(failed);
    };

    const onVisibility = () => {
      // Straight away on the way back; at the slower pace, or not at all, on
      // the way out.
      if (hidden()) wait(false);
      else void ask();
    };

    setStatus("connecting");
    void ask();
    document.addEventListener("visibilitychange", onVisibility);
    const stopWatching = onReturn(() => void ask());
    return () => {
      stopped = true;
      request?.abort();
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      stopWatching();
    };
  }, [key, owner, repo, whileHidden]);

  return state.key === key
    ? { status: state.status, entries: state.entries }
    : { status: "off", entries: [] };
}

/** The newest entry matching `test`, by version; 0 when there is none. */
export function latestVersion(
  entries: readonly ActivityEntry[],
  test: (entry: ActivityEntry) => boolean = () => true,
): number {
  let latest = 0;
  for (const entry of entries) if (entry.v > latest && test(entry)) latest = entry.v;
  return latest;
}
