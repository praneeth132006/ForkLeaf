"use client";

import { useEffect, useRef } from "react";

/** How long an unlocked note stays readable with nobody at the keyboard. */
export const AUTO_LOCK_MINUTES = 15;

const SIGNS_OF_LIFE = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"] as const;

/**
 * Calls `onIdle` once nobody has touched the page for a while.
 *
 * Measured against the clock rather than with one long timer: a sleeping
 * laptop stops timers, and waking it must not restart the wait.
 */
export function useAutoLock(active: boolean, onIdle: () => void, minutes = AUTO_LOCK_MINUTES) {
  const idle = useRef(onIdle);
  useEffect(() => {
    idle.current = onIdle;
  }, [onIdle]);

  useEffect(() => {
    if (!active) return;
    let last = Date.now();
    const limit = minutes * 60_000;
    const check = () => {
      if (Date.now() - last < limit) return;
      last = Date.now();
      idle.current();
    };
    const touched = () => {
      // Checked first, so the key press that wakes a sleeping screen locks
      // rather than counting as having been here all along.
      check();
      last = Date.now();
    };
    const timer = window.setInterval(check, 20_000);
    for (const name of SIGNS_OF_LIFE) {
      window.addEventListener(name, touched, { passive: true, capture: true });
    }
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      for (const name of SIGNS_OF_LIFE) {
        window.removeEventListener(name, touched, { capture: true });
      }
      document.removeEventListener("visibilitychange", check);
    };
  }, [active, minutes]);
}
