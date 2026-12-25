"use client";

import { useRef, useState } from "react";
import { Dialog } from "@/components/Dialog";
import {
  picturesIn,
  readPictureLabels,
  withinPicture,
  withPictureLabels,
  type HiddenPart,
} from "@/lib/picture-cards";

/** Draw boxes over a picture's labels; each becomes a flashcard. */
export function HidePartsDialog({
  content,
  resolve,
  onSave,
  onClose,
}: {
  content: string;
  resolve: (src: string) => string;
  onSave: (content: string) => void;
  onClose: () => void;
}) {
  const [pictures] = useState(() => picturesIn(content));
  const [chosen, setChosen] = useState(0);
  const picture = pictures[chosen];
  const held = (src?: string) =>
    readPictureLabels(content).find((each) => each.src === src)?.parts ?? [];
  const [parts, setParts] = useState<HiddenPart[]>(() => held(picture?.src));
  const frame = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const names = useRef<(HTMLInputElement | null)[]>([]);
  const [drawing, setDrawing] = useState<HiddenPart | null>(null);

  const at = (event: React.PointerEvent) => {
    const area = frame.current!.getBoundingClientRect();
    const part = (value: number, size: number) =>
      Math.min(100, Math.max(0, (value / (size || 1)) * 100));
    return {
      x: part(event.clientX - area.left, area.width),
      y: part(event.clientY - area.top, area.height),
    };
  };
  const add = (part: HiddenPart) => {
    setParts([...parts, part]);
    requestAnimationFrame(() => names.current[parts.length]?.focus());
  };
  const change = (index: number, next: Partial<HiddenPart>) =>
    setParts(
      parts.map((part, other) =>
        other === index
          ? { label: next.label ?? part.label, ...withinPicture({ ...part, ...next }) }
          : part,
      ),
    );
  const unnamed = parts.some((part) => !part.label.trim());

  if (!picture) {
    return (
      <Dialog title="Hide parts of a picture" onClose={onClose}>
        <p className="text-[13.5px] text-[var(--fl-text)]">
          This note has no picture yet. Paste one in or drag it onto the note, then come back.
        </p>
      </Dialog>
    );
  }

  const style = (part: HiddenPart) => ({
    left: `${part.left}%`,
    top: `${part.top}%`,
    width: `${part.width}%`,
    height: `${part.height}%`,
  });

  return (
    <Dialog
      title="Hide parts of a picture"
      subtitle="Each hidden part becomes a flashcard that asks what is under it"
      onClose={onClose}
      wide
    >
      <div className="grid gap-4 text-[13.5px] text-[var(--fl-text)]">
        {pictures.length > 1 && (
          <label className="grid gap-1">
            Picture
            <select
              className="fl-input"
              value={chosen}
              onChange={(event) => {
                const next = Number(event.target.value);
                setChosen(next);
                setParts(held(pictures[next]?.src));
              }}
            >
              {pictures.map((each, index) => (
                <option key={each.src} value={index}>
                  {each.alt || each.src}
                </option>
              ))}
            </select>
          </label>
        )}
        <p className="text-[var(--fl-muted)]">
          Drag across a part to cover it, then name it. With the keyboard: add a box, then move it
          with the arrow keys, and hold Shift to resize it.
        </p>
        <div
          ref={frame}
          data-testid="picture-frame"
          className="relative mx-auto w-fit cursor-crosshair touch-none select-none"
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            start.current = at(event);
            event.currentTarget.setPointerCapture?.(event.pointerId);
          }}
          onPointerMove={(event) => {
            const from = start.current;
            if (!from) return;
            const to = at(event);
            setDrawing({
              label: "",
              left: Math.min(from.x, to.x),
              top: Math.min(from.y, to.y),
              width: Math.abs(to.x - from.x),
              height: Math.abs(to.y - from.y),
            });
          }}
          onPointerUp={() => {
            start.current = null;
            setDrawing(null);
            // A click is not a box.
            if (drawing && drawing.width >= 1 && drawing.height >= 1) {
              add({ label: "", ...withinPicture(drawing) });
            }
          }}
          onPointerCancel={() => {
            start.current = null;
            setDrawing(null);
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a note's own picture */}
          <img
            src={resolve(picture.src)}
            alt={picture.alt}
            draggable={false}
            className="block max-h-[50vh] max-w-full"
          />
          {parts.map((part, index) => (
            <button
              key={index}
              type="button"
              aria-label={`Box ${index + 1}${part.label ? `, ${part.label}` : ""}`}
              style={style(part)}
              onKeyDown={(event) => {
                const step = {
                  ArrowLeft: [-1, 0],
                  ArrowRight: [1, 0],
                  ArrowUp: [0, -1],
                  ArrowDown: [0, 1],
                }[event.key];
                if (!step) return;
                event.preventDefault();
                const [x, y] = step as [number, number];
                change(
                  index,
                  event.shiftKey
                    ? { width: part.width + x, height: part.height + y }
                    : { left: part.left + x, top: part.top + y },
                );
              }}
              className="absolute flex items-center justify-center overflow-hidden rounded-sm border-2 border-[var(--fl-accent)] bg-[var(--fl-surface)]/80 text-[12px] font-semibold text-[var(--fl-text)]"
            >
              {index + 1}
            </button>
          ))}
          {drawing && (
            <span
              style={style(drawing)}
              className="pointer-events-none absolute border-2 border-dashed border-[var(--fl-accent)]"
            />
          )}
        </div>
        <ol className="grid gap-2">
          {parts.map((part, index) => (
            <li key={index} className="flex items-center gap-2">
              <span className="w-5 shrink-0 text-right">{index + 1}.</span>
              <input
                ref={(element) => {
                  names.current[index] = element;
                }}
                aria-label={`What is under box ${index + 1}`}
                value={part.label}
                onChange={(event) => change(index, { label: event.target.value })}
                placeholder="What is under it?"
                className="fl-input min-w-0 flex-1"
              />
              <button
                type="button"
                aria-label={`Remove box ${index + 1}`}
                onClick={() => setParts(parts.filter((_, other) => other !== index))}
                className="fl-btn fl-btn-ghost"
              >
                Remove
              </button>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="fl-btn fl-btn-primary"
            disabled={unnamed}
            onClick={() => onSave(withPictureLabels(content, picture, parts))}
          >
            Save
          </button>
          <button
            type="button"
            className="fl-btn fl-btn-ghost"
            onClick={() => add({ label: "", left: 40, top: 45, width: 20, height: 10 })}
          >
            Add a box
          </button>
          {unnamed && <span className="text-[var(--fl-muted)]">Name every box to save.</span>}
        </div>
      </div>
    </Dialog>
  );
}
