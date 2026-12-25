"use client";

import { useEffect } from "react";

/**
 * Keeps a copy of the app so it opens without a connection. See `public/sw.js`.
 *
 * Production only: a development server's files change under the same names.
 */
export function OfflineReady() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    // Once the page has settled, so it never competes with opening the notes.
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          await navigator.serviceWorker.register("/sw.js");
          const { active } = await navigator.serviceWorker.ready;
          active?.postMessage({
            type: "keep",
            urls: performance.getEntriesByType("resource").map((entry) => entry.name),
          });
        } catch {
          // A private window, or storage is full. The app works, online only.
        }
      })();
    }, 4000);
    return () => window.clearTimeout(timer);
  }, []);
  return null;
}
