"use client";

import { useEffect } from "react";

/** Hands the finished sign-in to the app, and offers a button if it is refused. */
export function OpenDesktopApp({ href }: { href: string }) {
  useEffect(() => {
    window.location.assign(href);
  }, [href]);

  return (
    <a href={href} className="fl-btn fl-btn-primary">
      Open ForkLeaf
    </a>
  );
}
