"use client";

import { useEffect, useState } from "react";

let asked: Promise<boolean> | null = null;

/**
 * Whether somebody is signed in, for the public pages.
 *
 * Asked by the browser rather than read while rendering: a page that reads a
 * cookie is made afresh for every visitor, and these pages are the same for
 * all of them but for one button.
 */
export function useSignedIn(): boolean {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let live = true;
    asked ??= fetch("/api/session")
      .then((response) => (response.ok ? response.json() : null))
      .then((session) => Boolean(session?.user))
      .catch(() => false);
    void asked.then((answer) => {
      if (live) setSignedIn(answer);
    });
    return () => {
      live = false;
    };
  }, []);
  return signedIn;
}
