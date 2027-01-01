"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A link that fetches its page when somebody reaches for it.
 *
 * Next's own fetches every link that scrolls into view. Each of those is a
 * request to the server, and one visit to the home page made forty-five of
 * them for pages almost nobody opened; the dashboard made one for every note
 * listed. Pointing at a link, tabbing to it or touching it comes well before
 * the click, so the page is still there by the time it is asked for.
 *
 * Use this rather than `next/link` everywhere in the app.
 */
export default function Link({
  onMouseEnter,
  onFocus,
  onTouchStart,
  ...props
}: Omit<ComponentProps<typeof NextLink>, "prefetch">) {
  const [wanted, setWanted] = useState(false);
  return (
    <NextLink
      {...props}
      // `null` is Next's default behaviour; `false` is never.
      prefetch={wanted ? null : false}
      onMouseEnter={(event) => {
        setWanted(true);
        onMouseEnter?.(event);
      }}
      onFocus={(event) => {
        setWanted(true);
        onFocus?.(event);
      }}
      onTouchStart={(event) => {
        setWanted(true);
        onTouchStart?.(event);
      }}
    />
  );
}
