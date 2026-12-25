"use client";

import { useMemo, useSyncExternalStore } from "react";
import { accentTheme, DARK_THEME, LIGHT_THEME, type MermaidTheme } from "@forkleaf/diagrams";
import { useDocumentTheme, type DocumentTheme } from "./useDocumentTheme";

/**
 * The colours a diagram on this page is drawn in: the app's, with the accent
 * the reader chose.
 *
 * The accent is read off the page for the same reason the theme is: this
 * package does not know the app's settings, only what they do to `<html>`.
 */
export function useDiagramTheme(theme?: DocumentTheme): MermaidTheme {
  const page = useDocumentTheme();
  const mode = theme ?? page;
  const accent = useSyncExternalStore(subscribe, readAccent, () => "");

  return useMemo(() => {
    const base = mode === "dark" ? DARK_THEME : LIGHT_THEME;
    // The page's accent is made for the page's own theme, and unreadable on the other.
    return mode === page && accent ? accentTheme(base, accent, pageFont()) : base;
  }, [mode, page, accent]);
}

function readAccent(): string {
  return getComputedStyle(document.documentElement).getPropertyValue("--fl-accent").trim();
}

function pageFont(): string {
  return getComputedStyle(document.body).fontFamily || LIGHT_THEME.fontFamily;
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "style"],
  });
  return () => observer.disconnect();
}
