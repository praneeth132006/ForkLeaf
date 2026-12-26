"use client";

import { useState, useMemo } from "react";
import { DIAGRAM_TEMPLATES, type DiagramTemplate } from "@forkleaf/diagrams";
import { DiagramBranch } from "./DiagramBranch";

const LINES = ["var(--fl-line-a)", "var(--fl-line-b)", "var(--fl-line-c)", "var(--fl-line-d)"];

export interface TemplateGalleryProps {
  onPick: (template: DiagramTemplate) => void;
  onCancel?: () => void;
}

/**
 * Groups, so the list reads as a menu rather than a wall.
 *
 * A first-time user does not know what a "quadrant chart" is, but does know
 * whether they are drawing a *process* or a *conversation*. Templates whose
 * kind is not listed here fall into "Other".
 */
const GROUPS: { label: string; kinds: string[] }[] = [
  { label: "Processes and flows", kinds: ["flowchart", "state", "journey"] },
  { label: "Conversations and time", kinds: ["sequence", "gantt", "timeline", "gitgraph"] },
  { label: "Structure and data", kinds: ["class", "er", "mindmap"] },
  { label: "Numbers", kinds: ["pie", "quadrant"] },
];

/**
 * The starter-diagram picker.
 *
 * Mermaid's real barrier is the blank page, so this is the first thing shown
 * when a diagram block is empty: pick something that already works, then edit.
 * Each card shows a small drawing of the shape it produces — the previous
 * version showed an emoji, which told you nothing about what you were choosing.
 */
export function TemplateGallery({ onPick, onCancel }: TemplateGalleryProps) {
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return DIAGRAM_TEMPLATES;

    return DIAGRAM_TEMPLATES.filter(
      (template) =>
        template.title.toLowerCase().includes(needle) ||
        template.description.toLowerCase().includes(needle) ||
        template.kind.includes(needle),
    );
  }, [query]);

  const grouped = useMemo(() => {
    const remaining = new Set(results);
    const sections = GROUPS.map((group) => {
      const items = results.filter((template) => group.kinds.includes(template.kind));
      items.forEach((item) => remaining.delete(item));
      return { label: group.label, items };
    }).filter((section) => section.items.length > 0);

    if (remaining.size > 0) {
      sections.push({ label: "Other", items: [...remaining] });
    }
    return sections;
  }, [results]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-2 px-5 pb-3 pt-1 sm:px-7">
        <div className="relative min-w-0 flex-1">
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fl-muted)]"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
          >
            <circle cx="7" cy="7" r="4.5" />
            <path d="m10.5 10.5 3 3" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search the examples"
            aria-label="Search diagram templates"
            autoFocus
            className="fl-input !py-2 !pl-8"
          />
        </div>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="shrink-0 rounded-full px-3 py-2 text-[13.5px] text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
          >
            Back
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-4 sm:px-7">
        <div className="grid gap-x-10 gap-y-9 md:grid-cols-2">
          {grouped.map((section, index) => (
            <DiagramBranch
              key={section.label}
              title={section.label}
              line={LINES[index % LINES.length]!}
              items={section.items.map((template) => ({
                ...template,
                onPick: () => onPick(template),
              }))}
            />
          ))}
        </div>

        {results.length === 0 && (
          <p className="py-12 text-center text-sm text-[var(--fl-muted)]">
            No example matches “{query}”.
          </p>
        )}
      </div>
    </div>
  );
}
