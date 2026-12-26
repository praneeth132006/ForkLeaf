"use client";

import type { CSSProperties } from "react";
import { TemplateThumbnail } from "./TemplateThumbnail";

/**
 * A group of diagrams to pick from, drawn as a branch with each one hanging
 * off it. Pointing at one lights the line that leads to it.
 */
export function DiagramBranch({
  title,
  hint,
  line,
  items,
}: {
  title: string;
  hint?: string;
  /** The colour the branch is drawn in. */
  line: string;
  items: { id: string; kind: string; title: string; description: string; onPick: () => void }[];
}) {
  if (items.length === 0) return null;

  return (
    <section className="fl-pick relative" style={{ "--branch": line } as CSSProperties}>
      <span aria-hidden="true" className="fl-footer-dot" />
      <div className="flex flex-wrap items-baseline gap-x-2.5 pl-7">
        <h3 className="text-[16px] font-medium leading-[22px] text-[var(--fl-text)]">{title}</h3>
        {hint && <p className="text-[13px] leading-[22px] text-[var(--fl-muted)]">{hint}</p>}
      </div>
      <div className="pl-[6px] pt-2 [--fl-stem:1rem]">
        <ul className="fl-twigs">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={item.onPick}
                className="group flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--fl-elevated)] focus-visible:bg-[var(--fl-elevated)]"
              >
                <TemplateThumbnail kind={item.kind} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-medium leading-5 text-[var(--fl-text)]">
                    {item.title}
                  </span>
                  <span className="block text-[13px] leading-[18px] text-[var(--fl-muted)]">
                    {item.description}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
