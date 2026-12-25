// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { listMarkerFor } from "./list-marker";

afterEach(() => localStorage.clear());

it("keeps the mark a note uses, whatever was chosen", () => {
  localStorage.setItem("forkleaf:list-marker", "+");
  expect(listMarkerFor("text\n\n* one\n- two")).toBe("*");
  expect(listMarkerFor("---\n\n* * *\n\n```\n* code\n```\n\n- one")).toBe("-");
});

it("uses the chosen mark where there is no list yet, and dashes otherwise", () => {
  expect(listMarkerFor("no list")).toBe("-");
  localStorage.setItem("forkleaf:list-marker", "*");
  expect(listMarkerFor("**bold** start")).toBe("*");
  localStorage.setItem("forkleaf:list-marker", "nonsense");
  expect(listMarkerFor("")).toBe("-");
});
