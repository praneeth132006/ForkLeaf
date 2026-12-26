"use client";

import { DIAGRAM_TYPES, type DiagramKind } from "@forkleaf/diagrams";
import { DiagramBranch } from "./DiagramBranch";

export interface DiagramTypePickerProps {
  onPick: (kind: DiagramKind) => void;
  /** Opens the worked-example gallery instead. */
  onBrowseTemplates: () => void;
  /** Absent while the diagram is still empty, so there is nothing to go back to. */
  onCancel?: () => void;
}

/**
 * "What are you drawing?"
 *
 * The first thing a new diagram used to show was a gallery of twelve finished
 * examples — which asks you to pick a diagram before you have been asked what
 * you want to draw, and then hands you somebody else's login flow to edit into
 * your own. Editing an example into a different diagram is more work than
 * starting from nothing, so nothing is what this leads to: choose a type, get a
 * blank canvas with that type's own shapes in the palette.
 *
 * The gallery is still here, one click away, for anyone who would rather have
 * the shape handed to them.
 */
export function DiagramTypePicker({ onPick, onBrowseTemplates, onCancel }: DiagramTypePickerProps) {
  const drawable = DIAGRAM_TYPES.filter((type) => type.drawable);
  const typed = DIAGRAM_TYPES.filter((type) => !type.drawable);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-8 pt-2 sm:px-7">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h2 className="text-[1.75rem] font-medium leading-tight tracking-[-0.03em] text-[var(--fl-text)]">
            What are you drawing?
          </h2>
          <p className="mt-1.5 text-[14.5px] text-[var(--fl-muted)]">
            Pick one to start. You can change the type later.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onBrowseTemplates}
            className="rounded-full border border-[var(--fl-border-strong)] px-4 py-2 text-[13.5px] font-medium text-[var(--fl-text)] transition-colors hover:border-[var(--fl-accent)] hover:text-[var(--fl-accent)]"
          >
            Start from an example
          </button>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-full px-3 py-2 text-[13.5px] text-[var(--fl-muted)] transition-colors hover:bg-[var(--fl-elevated)] hover:text-[var(--fl-text)]"
            >
              Back
            </button>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-x-10 gap-y-9 md:grid-cols-2">
        <DiagramBranch
          title="Draw it"
          hint="Drag shapes and arrows on a canvas"
          line="var(--fl-line-a)"
          items={drawable.map((type) => ({
            ...type,
            id: type.kind,
            onPick: () => onPick(type.kind),
          }))}
        />
        <DiagramBranch
          title="Type it"
          hint="Numbers and dates, quicker to write"
          line="var(--fl-line-b)"
          items={typed.map((type) => ({ ...type, id: type.kind, onPick: () => onPick(type.kind) }))}
        />
      </div>
    </div>
  );
}
