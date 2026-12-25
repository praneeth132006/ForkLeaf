// @vitest-environment jsdom
import React, { useRef } from "react";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useEdgePeek } from "./useEdgePeek";

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function Column({ enabled = true }: { enabled?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const out = useEdgePeek("left", enabled, ref);
  return (
    <div ref={ref} data-out={out}>
      <input />
    </div>
  );
}
const move = (clientX: number, over: { buttons?: number; pointerType?: string } = {}) =>
  act(() => {
    const event = new MouseEvent("pointermove", { clientX, buttons: over.buttons ?? 0 });
    Object.defineProperty(event, "pointerType", { value: over.pointerType ?? "mouse" });
    window.dispatchEvent(event);
  });
const wait = () => act(() => void vi.advanceTimersByTime(500));

it("comes out at the edge and goes when the mouse leaves", () => {
  const { container } = render(<Column />);
  const out = () => container.querySelector("[data-out]")!.getAttribute("data-out");
  move(300);
  expect(out()).toBe("false");
  move(1);
  expect(out()).toBe("true");
  move(300);
  wait();
  expect(out()).toBe("false");
});

it("stays while something in it is being typed in", () => {
  const { container } = render(<Column />);
  move(1);
  act(() => container.querySelector("input")!.focus());
  move(300);
  wait();
  expect(container.querySelector("[data-out]")!.getAttribute("data-out")).toBe("true");
});

it("ignores a finger, a drag passing by, and being switched off", () => {
  const { container, rerender } = render(<Column />);
  const out = () => container.querySelector("[data-out]")!.getAttribute("data-out");
  move(1, { pointerType: "touch" });
  move(1, { buttons: 1 });
  expect(out()).toBe("false");
  rerender(<Column enabled={false} />);
  move(1);
  expect(out()).toBe("false");
});
