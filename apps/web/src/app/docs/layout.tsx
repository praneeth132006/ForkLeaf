import React from "react";
import type { Metadata } from "next";
import { SiteShell } from "@/components/SiteShell";
import { DocsSidebar } from "./DocsSidebar";

export const metadata: Metadata = {
  title: {
    default: "Documentation",
    template: "%s · ForkLeaf Docs",
  },
  description:
    "How ForkLeaf works: the editor, Mermaid diagrams, GitHub sync, conflict resolution, exporting and security.",
};

export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell>
      <div className="mx-auto w-full max-w-6xl gap-x-14 px-6 py-10 lg:grid lg:grid-cols-[14.5rem_minmax(0,1fr)] lg:py-16">
        {/* Sticky rather than fixed, so it scrolls with short pages and stops
            at the footer instead of overlapping it. */}
        <aside className="mb-10 lg:sticky lg:top-24 lg:mb-0 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:pb-8 lg:pr-1">
          <DocsSidebar id="docs-contents" />
        </aside>

        <div className="min-w-0">{children}</div>
      </div>
    </SiteShell>
  );
}
