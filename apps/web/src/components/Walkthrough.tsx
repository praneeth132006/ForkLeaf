"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { WalkthroughStep } from "@/lib/walkthrough";

/** How far somebody got: `finished` is false when the tour was skipped. */
export interface WalkthroughResult {
  step: number;
  steps: number;
  finished: boolean;
}

const CARD = 330;
const GAP = 14;
const EDGE = 12;

/**
 * The tour of the editor: a light on one control at a time, and a card saying
 * what it is for.
 *
 * It points at the real controls rather than at pictures of them, so what is
 * learnt is where things are. A step whose control is not on this screen (a
 * phone hides the file list, a notebook with no note open has no views to
 * choose) is left out rather than explained in its absence.
 */
export function Walkthrough({
  steps,
  onClose,
}: {
  steps: readonly WalkthroughStep[];
  onClose: (result: WalkthroughResult) => void;
}) {
  // Decided once, on opening, so the count does not change halfway through.
  const [shown] = useState(() =>
    steps.filter((step) => step.always || !step.target || find(step.target)),
  );
  const [index, setIndex] = useState(0);
  const [spot, setSpot] = useState<DOMRect | null>(null);
  const [height, setHeight] = useState(200);
  // A turned phone or a resized window moves a card that points at nothing too.
  const [screen, setScreen] = useState("");
  const cardRef = useRef<HTMLDivElement | null>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);

  const step = shown[index];
  const last = index === shown.length - 1;

  const close = useCallback(
    (finished: boolean) => onClose({ step: index + 1, steps: shown.length, finished }),
    [index, shown.length, onClose],
  );

  const go = useCallback(
    (by: number) => {
      const to = index + by;
      if (to >= shown.length) close(true);
      else setIndex(Math.max(0, to));
    },
    [index, shown.length, close],
  );

  useLayoutEffect(() => {
    const measure = () => {
      setSpot((step?.target && find(step.target)?.getBoundingClientRect()) || null);
      setHeight(cardRef.current?.offsetHeight || 200);
      setScreen(`${window.innerWidth}x${window.innerHeight}`);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [step]);

  // Focus is held by the card, and given back to whatever had it.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    return () => before?.focus?.();
  }, []);
  useEffect(() => nextRef.current?.focus(), [index]);

  useEffect(() => {
    // Capture, so the editor's own shortcuts do not run behind the tour.
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(false);
      else if (event.key === "ArrowRight") go(1);
      else if (event.key === "ArrowLeft") go(-1);
      else if (event.key === "Tab") {
        const buttons = [...(cardRef.current?.querySelectorAll("button") ?? [])];
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const to = (at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
        buttons[to]?.focus();
      } else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [go, close]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `screen` is read from the window
  const place = useMemo(() => placeCard(spot, height), [spot, height, screen]);
  if (!step) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="fl-tour-title"
      aria-describedby="fl-tour-body"
      className={`fixed inset-0 z-[60] ${spot ? "" : "bg-black/55"}`}
    >
      {spot && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl transition-all duration-200 motion-reduce:transition-none"
          style={{
            left: spot.left - 4,
            top: spot.top - 4,
            width: spot.width + 8,
            height: spot.height + 8,
            boxShadow: "0 0 0 2px var(--fl-accent), 0 0 0 200vmax rgb(0 0 0 / 0.55)",
          }}
        />
      )}

      <div
        ref={cardRef}
        className="fixed max-w-[calc(100vw-24px)] rounded-2xl border border-[var(--fl-border)] bg-[var(--fl-surface)] p-4 shadow-[var(--fl-shadow-lg)]"
        style={{ width: CARD, ...place }}
      >
        <div aria-live="polite">
          <h2 id="fl-tour-title" className="text-[15px] font-semibold text-[var(--fl-text)]">
            {step.title}
          </h2>
          <p
            id="fl-tour-body"
            className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--fl-muted)]"
          >
            {step.body}
          </p>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <span className="mr-auto text-[12px] tabular-nums text-[var(--fl-muted)]">
            {index + 1} of {shown.length}
          </span>
          {!last && (
            <button
              type="button"
              onClick={() => close(false)}
              className="rounded-lg px-2.5 py-1.5 text-[13px] text-[var(--fl-muted)] transition-colors hover:text-[var(--fl-text)]"
            >
              Skip
            </button>
          )}
          {index > 0 && (
            <button
              type="button"
              onClick={() => go(-1)}
              className="rounded-lg px-2.5 py-1.5 text-[13px] text-[var(--fl-text)] transition-colors hover:bg-[var(--fl-elevated)]"
            >
              Back
            </button>
          )}
          <button
            ref={nextRef}
            type="button"
            onClick={() => go(1)}
            className="rounded-lg bg-[var(--fl-accent)] px-3 py-1.5 text-[13px] font-semibold text-[var(--fl-accent-contrast)] transition-colors hover:bg-[var(--fl-accent-hover)]"
          >
            {last ? "Start writing" : index === 0 ? "Show me" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The control carrying this name, if it is on screen. */
function find(target: string): HTMLElement | null {
  for (const element of document.querySelectorAll<HTMLElement>(`[data-tour="${target}"]`)) {
    const { width, height } = element.getBoundingClientRect();
    if (width > 0 && height > 0) return element;
  }
  return null;
}

/** Beside a tall thing, under a short one, over one at the bottom, and always on screen. */
function placeCard(spot: DOMRect | null, height: number): { left: number; top: number } {
  const { innerWidth: across, innerHeight: down } = window;
  const width = Math.min(CARD, across - EDGE * 2);
  const clamp = (value: number, size: number, room: number) =>
    Math.max(EDGE, Math.min(value, room - size - EDGE));

  if (!spot) return { left: (across - width) / 2, top: clamp((down - height) / 2, height, down) };

  if (spot.height > down / 2) {
    const middle = clamp(spot.top + spot.height / 4, height, down);
    if (spot.right + GAP + width < across) return { left: spot.right + GAP, top: middle };
    if (spot.left - GAP - width > 0) return { left: spot.left - GAP - width, top: middle };
    return { left: (spot.left + spot.right - width) / 2, top: middle };
  }

  const below = spot.bottom + GAP;
  const top = below + height < down ? below : spot.top - GAP - height;
  return { left: clamp(spot.left, width, across), top: clamp(top, height, down) };
}
