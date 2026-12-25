"use client";

import { useEffect, useState, type RefObject } from "react";

/** How close to the edge of the window counts as reaching it. */
const EDGE = 5;
/** How far past the column the mouse may stray before it goes away. */
const SLACK = 20;
const LINGER_MS = 260;

/**
 * A column that slides out when the mouse reaches its edge of the window, and
 * goes away when the mouse leaves it.
 *
 * It stays while something inside it is being typed in, and while a menu or a
 * dialog it opened is up. Only a mouse opens it: a finger has no way to rest on
 * an edge, and gets a button instead.
 */
export function useEdgePeek(
  side: "left" | "right",
  enabled: boolean,
  panel: RefObject<HTMLElement | null>,
): boolean {
  const [out, setOut] = useState(false);
  if (out && !enabled) setOut(false);

  useEffect(() => {
    if (!enabled) return;
    let leaving = 0;
    const stay = () => {
      window.clearTimeout(leaving);
      leaving = 0;
    };
    const held = () => {
      const focused = document.activeElement;
      return (
        document.querySelector('[role="menu"], [role="dialog"]') !== null ||
        (focused instanceof HTMLElement &&
          panel.current?.contains(focused) === true &&
          focused.matches("input, textarea, select, [contenteditable]"))
      );
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = panel.current?.getBoundingClientRect();
      const fromEdge = side === "left" ? event.clientX : window.innerWidth - event.clientX;
      if (fromEdge <= EDGE) {
        // With a button down it is a selection or a drag passing by.
        if (event.buttons === 0) {
          stay();
          setOut(true);
        }
        return;
      }
      const over = box !== undefined && fromEdge <= box.width + SLACK;
      if (over || event.buttons !== 0) stay();
      else if (!leaving) {
        leaving = window.setTimeout(() => {
          leaving = 0;
          if (!held()) setOut(false);
        }, LINGER_MS);
      }
    };
    // A quick mouse is out of the window before it is ever seen at the edge.
    const onLeave = (event: MouseEvent) => {
      const past = side === "left" ? event.clientX <= 0 : event.clientX >= window.innerWidth - 1;
      if (past && event.buttons === 0) {
        stay();
        setOut(true);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector('[role="menu"], [role="dialog"]')) {
        setOut(false);
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    window.addEventListener("keydown", onKey);
    return () => {
      stay();
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("keydown", onKey);
    };
  }, [enabled, side, panel]);

  return out && enabled;
}
