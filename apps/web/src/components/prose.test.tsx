// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { A } from "./prose";

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href} data-prefetches>
      {children}
    </a>
  ),
}));

afterEach(cleanup);

describe("A", () => {
  it("never fetches a sign-in ahead of the press", () => {
    render(<A href="/api/auth/github?access=public">sign in</A>);
    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe("/api/auth/github?access=public");
    expect(link.hasAttribute("data-prefetches")).toBe(false);
    expect(link.hasAttribute("target")).toBe(false);
  });

  it("opens a page of ours through the router", () => {
    render(<A href="/docs/signing-in">Signing in</A>);
    expect(screen.getByRole("link").hasAttribute("data-prefetches")).toBe(true);
  });
});
