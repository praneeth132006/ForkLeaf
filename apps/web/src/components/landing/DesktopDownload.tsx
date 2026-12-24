"use client";

import { useSyncExternalStore } from "react";
import type { DesktopTarget } from "@/lib/desktop-download";

/**
 * The desktop app, offered under the hero's buttons.
 *
 * One link for the computer the visitor is on, and the others beside it in
 * small type. Which computer that is can only be told in the browser, so the
 * server renders the neutral version ("Desktop app for …") and the browser
 * names the visitor's own system once it is running.
 *
 * Apple silicon and Intel Macs cannot be told apart from a web page, so a Mac
 * gets the Apple silicon build (every Mac sold since 2020) with Intel beside it.
 */

type Platform = "mac" | "windows" | "linux" | "other";

function detect(): Platform {
  const agent = navigator.userAgent;
  if (/iPhone|iPad|iPod|Android/i.test(agent)) return "other";
  if (/Mac/i.test(agent)) return "mac";
  if (/Win/i.test(agent)) return "windows";
  if (/Linux|X11|CrOS/i.test(agent)) return "linux";
  return "other";
}

const noSubscription = () => () => {};

const PRIMARY: Record<Exclude<Platform, "other">, { target: DesktopTarget; label: string }> = {
  mac: { target: "mac-arm64", label: "Download for Mac" },
  windows: { target: "windows-x64", label: "Download for Windows" },
  linux: { target: "linux-appimage", label: "Download for Linux" },
};

const OTHERS: Record<Platform, { target: DesktopTarget; label: string }[]> = {
  mac: [
    { target: "mac-x64", label: "Intel Mac" },
    { target: "windows-x64", label: "Windows" },
    { target: "linux-appimage", label: "Linux" },
  ],
  windows: [
    { target: "mac-arm64", label: "Mac" },
    { target: "linux-appimage", label: "Linux" },
  ],
  linux: [
    { target: "linux-deb", label: ".deb" },
    { target: "mac-arm64", label: "Mac" },
    { target: "windows-x64", label: "Windows" },
  ],
  other: [
    { target: "mac-arm64", label: "Mac" },
    { target: "windows-x64", label: "Windows" },
    { target: "linux-appimage", label: "Linux" },
  ],
};

export function DesktopDownload({ className = "" }: { className?: string }) {
  const platform = useSyncExternalStore<Platform>(noSubscription, detect, () => "other");
  const primary = platform === "other" ? null : PRIMARY[platform];

  return (
    <p
      className={`flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[var(--fl-muted)] ${className}`}
    >
      {primary ? (
        <a
          href={`/download/${primary.target}`}
          className="inline-flex items-center gap-1.5 font-medium text-[var(--fl-text)] underline decoration-[var(--fl-border-strong)] underline-offset-[3px] transition-colors hover:decoration-[var(--fl-text)]"
        >
          <DownloadGlyph />
          {primary.label}
        </a>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-[var(--fl-text)]">
          <DownloadGlyph />
          Desktop app for
        </span>
      )}
      {OTHERS[platform].map((other, index) => (
        <span key={other.target} className="inline-flex items-center gap-2.5">
          {(primary || index > 0) && <span aria-hidden="true">·</span>}
          <a
            href={`/download/${other.target}`}
            className="underline decoration-[var(--fl-border-strong)] underline-offset-[3px] transition-colors hover:text-[var(--fl-text)]"
          >
            {other.label}
          </a>
        </span>
      ))}
      {platform === "mac" && (
        <span className="basis-full text-[12px]">
          If macOS will not open it the first time, go to System Settings, then Privacy &amp;
          Security, and choose Open Anyway.
        </span>
      )}
    </p>
  );
}

function DownloadGlyph() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 2.5v7M5 6.75l3 3 3-3M3 12.75h10" />
    </svg>
  );
}
