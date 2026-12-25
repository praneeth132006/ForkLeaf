import { expect, it } from "vitest";
import { closedShapes } from "./closed-shapes";

it("keeps the shapes and leaves out the open lines", () => {
  expect(closedShapes("M2.5 3.5h11v9h-11zM2.5 10l3-3 3 3M10 6h.01")).toBe("M2.5 3.5h11v9h-11z");
  expect(closedShapes("M8 3.5v9M3.5 8h9")).toBe("");
  expect(closedShapes("M1 1h2zM5 5l1 1M9 9h2z")).toBe("M1 1h2zM9 9h2z");
});
