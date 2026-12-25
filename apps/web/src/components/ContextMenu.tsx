"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * The right-click menu used by the note tree.
 *
 * A folder needs four actions — new note, new subfolder, rename, delete — and
 * hanging four buttons off every row is what turned the sidebar into a grid of
 * icons the moment a pointer went near it, with the folder names squeezed into
 * whatever was left. A context menu is where people already look for those
 * actions, and it costs the resting state nothing.
 */

export interface MenuItem {
  label: string;
  onSelect: () => void;
  /** Tells two items with the same label apart. */
  id?: string;
  /** Marks the one that is already chosen. */
  current?: boolean;
  /** Draws the item in the danger colour and puts it below a divider. */
  destructive?: boolean;
  disabled?: boolean;
}

export interface MenuPosition {
  x: number;
  y: number;
}

export function ContextMenu({
  position,
  items,
  onClose,
  label = "Actions",
}: {
  label?: string;
  position: MenuPosition;
  items: MenuItem[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState(position);

  // The keyboard goes into the menu with it, and back where it was after.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const menu = ref.current;
    menu?.querySelector<HTMLElement>("[role=menuitem]:not(:disabled)")?.focus({
      preventScroll: true,
    });
    return () => {
      // Only if nothing else has taken it: an item may have opened a dialog.
      if (document.activeElement === document.body || menu?.contains(document.activeElement)) {
        opener?.focus({ preventScroll: true });
      }
    };
  }, []);

  const walk = (event: React.KeyboardEvent) => {
    const entries = [
      ...(ref.current?.querySelectorAll<HTMLElement>("[role=menuitem]:not(:disabled)") ?? []),
    ];
    const at = entries.indexOf(document.activeElement as HTMLElement);
    const last = entries.length - 1;
    let next: number | null = null;
    if (event.key === "ArrowDown") next = at === last ? 0 : at + 1;
    else if (event.key === "ArrowUp") next = at <= 0 ? last : at - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    else if (event.key === "Tab") {
      event.preventDefault();
      onClose();
      return;
    } else if (/^[\p{L}\p{N}]$/u.test(event.key) && !event.metaKey && !event.ctrlKey) {
      const order = [...entries.slice(at + 1), ...entries.slice(0, at + 1)];
      const hit = order.find((entry) =>
        entry.textContent?.toLowerCase().startsWith(event.key.toLowerCase()),
      );
      if (hit) next = entries.indexOf(hit);
    }
    if (next === null) return;
    event.preventDefault();
    entries[next]?.focus();
  };

  // Flipped back on screen after measuring: a menu opened near the bottom edge
  // otherwise renders half of itself past the fold, where the destructive item
  // usually is.
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const { width, height } = element.getBoundingClientRect();
    setPlace({
      x: Math.min(position.x, window.innerWidth - width - 8),
      y: Math.min(position.y, window.innerHeight - height - 8),
    });
  }, [position]);

  useEffect(() => {
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && ref.current?.contains(event.target)) return;
      onClose();
    };
    // Its own list may scroll; it is the page moving under it that ends it.
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && ref.current?.contains(event.target)) return;
      onClose();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    // `pointerdown` rather than `click`, so scrolling or clicking straight into
    // another row does not leave the menu floating over the new selection.
    window.addEventListener("pointerdown", dismiss);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onClose);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("pointerdown", dismiss);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [onClose]);

  // On the page itself: a `fixed` box inside a container-query element is
  // placed against that element, not against the window.
  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={label}
      onKeyDown={walk}
      style={{ left: place.x, top: place.y }}
      className="fixed z-50 max-h-[70dvh] min-w-[11rem] max-w-[min(24rem,calc(100vw-1rem))] overflow-x-hidden overflow-y-auto rounded-xl border border-[var(--fl-border)] bg-[var(--fl-surface)] py-1 shadow-[var(--fl-shadow-lg)]"
    >
      {items.map((item, index) => {
        const firstDestructive = item.destructive && !items[index - 1]?.destructive && index > 0;

        return (
          <div key={item.id ?? item.label}>
            {firstDestructive && <div className="my-1 h-px bg-[var(--fl-border)]" />}
            <button
              type="button"
              role="menuitem"
              disabled={item.disabled}
              aria-current={item.current || undefined}
              onClick={() => {
                onClose();
                item.onSelect();
              }}
              className={`block w-full truncate px-3 py-1.5 text-left text-[13px] transition-colors pointer-coarse:py-2.5 disabled:opacity-40 ${
                item.destructive
                  ? "text-[var(--fl-danger)] hover:bg-[var(--fl-danger)]/10"
                  : "text-[var(--fl-text)] hover:bg-[var(--fl-elevated)] focus-visible:bg-[var(--fl-elevated)]"
              }`}
            >
              {item.current && <span aria-hidden="true">✓ </span>}
              {item.label}
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}

/** Menu state, plus the handler that opens it from a right-click. */
export function useContextMenu<T>() {
  const [menu, setMenu] = useState<{ position: MenuPosition; target: T } | null>(null);

  const open = (
    event: { clientX: number; clientY: number; preventDefault: () => void },
    target: T,
  ) => {
    event.preventDefault();
    setMenu({ position: { x: event.clientX, y: event.clientY }, target });
  };

  return { menu, open, close: () => setMenu(null) };
}
