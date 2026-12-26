// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DocsSidebar } from "./DocsSidebar";
import { DOC_SECTIONS, findDocPages } from "./nav";

let pathname = "/docs";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

afterEach(() => {
  cleanup();
  pathname = "/docs";
});

const pages = () =>
  [...document.querySelectorAll("nav a")].map((link) => link.getAttribute("href"));

describe("DocsSidebar", () => {
  it("opens the section being read, and marks the page", () => {
    pathname = "/docs/sync";
    render(<DocsSidebar id="contents" />);
    const github = DOC_SECTIONS.find((section) => section.title === "GitHub")!;
    expect(pages()).toEqual(github.pages.map((page) => `/docs/${page.slug}`));
    expect(document.querySelector('[aria-current="page"]')?.getAttribute("href")).toBe(pathname);
  });

  it("opens and closes a section by hand", () => {
    render(<DocsSidebar id="contents" />);
    expect(pages()).toEqual([]);
    fireEvent.click(screen.getByText("Help"));
    expect(pages()).toContain("/docs/faq");
    fireEvent.click(screen.getByText("Help"));
    expect(pages()).toEqual([]);
  });

  it("finds a page in any section, and says when there is none", () => {
    render(<DocsSidebar id="contents" />);
    const search = screen.getByLabelText("Find a documentation page");
    fireEvent.change(search, { target: { value: "conflicts" } });
    expect(pages()).toContain("/docs/conflicts");
    fireEvent.change(search, { target: { value: "teleportation" } });
    expect(screen.getByRole("status").textContent).toBe("No page matches that.");
  });
});

describe("findDocPages", () => {
  it("needs every word, and drops sections with nothing left", () => {
    const found = findDocPages("offline commits");
    expect(found.flatMap((section) => section.pages.map((page) => page.slug))).toEqual(["sync"]);
  });
});
