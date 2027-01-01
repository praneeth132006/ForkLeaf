// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Link from "./Link";

vi.mock("next/link", () => ({
  default: ({ prefetch, ...props }: { prefetch: boolean | null; href: string }) => (
    <a {...props} data-prefetch={String(prefetch)} />
  ),
}));

afterEach(cleanup);

describe("Link", () => {
  it.each(["mouseEnter", "focus", "touchStart"] as const)(
    "fetches its page on %s, and not before",
    (reach) => {
      render(<Link href="/docs">Docs</Link>);
      const link = screen.getByRole("link");
      expect(link.getAttribute("data-prefetch")).toBe("false");
      fireEvent[reach](link);
      expect(link.getAttribute("data-prefetch")).toBe("null");
    },
  );

  it("still tells whoever else was listening", () => {
    const onMouseEnter = vi.fn();
    render(
      <Link href="/docs" onMouseEnter={onMouseEnter}>
        Docs
      </Link>,
    );
    fireEvent.mouseEnter(screen.getByRole("link"));
    expect(onMouseEnter).toHaveBeenCalledTimes(1);
  });
});
